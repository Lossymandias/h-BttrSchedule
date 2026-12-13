import os
import time
import json
from functools import lru_cache

from ortools.sat.python import cp_model

from parser import parse_problem_from_json
from projDefinition import (
    cClient,
    cGlobCycle,
    cGlobMeeting,
    cGlobMeetingResourcesLink,
    cMeeting,
    cResource,
)

# === HELPERS ===
# A meeting is a (day, start) pair of integers plus a constant length (in quanta).
# T = day * n_quanta + start is its absolute start, and the occupied quanta are
# start .. start + length - 1 of that day. The meeting is modelled as a fixed size interval
# on T, so "no overlap" (client / resource) is a single global NoOverlap constraint instead
# of one disjunction for every pair of meetings.


@lru_cache(maxsize=None)
def hAllowedStartRanges(avail: str, length: int) -> tuple[tuple[int, int], ...]:
    """Maximal [a, b] ranges of start quanta where avail[start:start+length] is all '1'."""
    if length <= 0 or length > len(avail):
        return ()
    ranges, a = [], None
    for s in range(len(avail) - length + 1):
        ok = all(ch == "1" for ch in avail[s : s + length])
        if ok and a is None:
            a = s
        if not ok and a is not None:
            ranges.append((a, s - 1))
            a = None
    if a is not None:
        ranges.append((a, len(avail) - length))
    return tuple(ranges)


def hStartDomainByWeeklyAvailability(
    lo: int, hi: int, weekly: list[str], length: int, n_quanta: int, n_days_week: int
) -> cp_model.Domain:
    """
    Domain of the absolute start T = day * n_quanta + start that fits inside the weekly
    availability (looked up with day % n_days_week) for every day in [lo, hi].
    """
    flat: list[int] = []
    for d in range(lo, hi + 1):
        wd = d % n_days_week
        avail = weekly[wd] if wd < len(weekly) else "1" * n_quanta
        for a, b in hAllowedStartRanges(avail, length):
            flat += [d * n_quanta + a, d * n_quanta + b]
    return cp_model.Domain.FromFlatIntervals(flat)


def hWindowsIntersect(a: dict, b: dict) -> bool:
    """Static check: can the two meetings ever fall on the same calendar day?"""
    return a["lo"] <= b["hi"] and b["lo"] <= a["hi"]


def hPossibleResourceUnits(m: dict, resource: cResource, n_days_week: int) -> tuple[int, ...]:
    """Units that have at least one feasible start on at least one possible weekday."""
    possible_weekdays = {d % n_days_week for d in range(m["lo"], m["hi"] + 1)}
    candidates = []
    for unit_idx, instance in enumerate(resource.GetInstances()):
        weekly = tuple(str(x).strip() for x in instance.GetSchedules())
        feasible = False
        for weekday in possible_weekdays:
            if weekday >= len(weekly) or hAllowedStartRanges(weekly[weekday], m["length"]):
                feasible = True
                break
        if feasible:
            candidates.append(unit_idx)
    return tuple(candidates)


def hBuildDependencyPairs(M: list[dict], eGlobMeeting: cGlobMeeting, eGlobCycle: cGlobCycle):
    """
    Expands the rule based dependencies of the protocol into concrete pairs of meetings of ONE
    client: (idx_before, idx_after, min_days, gap_quanta) meaning
        day(after) >= day(before) + min_days
        and, if min_days == 0 and both are on the same day:
        start(after) >= start(before) + length(before) + gap_quanta
    Includes the rules of the json ("meetings.dependencies") and the order of the visits
    (every meeting of a visit comes after the closing meeting of the previous visit).
    """
    by_key = {(m["typeMeeting"], m["cycleMeeting"]): i for i, m in enumerate(M)}
    present = {m["cycleMeeting"] for m in M}
    order = [c for c in eGlobCycle.GetCycleOrder() if c in present]
    order += sorted(present - set(order))

    pairs: dict[tuple[int, int], tuple[int, int]] = {}

    def add(b: int, a: int, min_days: int, gap: int):
        old = pairs.get((b, a), (0, 0))
        pairs[(b, a)] = (max(old[0], min_days), max(old[1], gap))

    for rule in eGlobMeeting.GetDependencyRules():
        if rule["kind"] != "precedence":
            continue
        cycles = order if rule["cycles"] == "*" else [c for c in rule["cycles"] if c in present]
        for c in cycles:
            types_c = [m["typeMeeting"] for m in M if m["cycleMeeting"] == c]
            befores = types_c if rule["before"] == "*" else [rule["before"]]
            afters = types_c if rule["after"] == "*" else [rule["after"]]
            for tb in befores:
                for ta in afters:
                    ib, ia = by_key.get((tb, c)), by_key.get((ta, c))
                    if tb == ta or ib is None or ia is None:
                        continue
                    add(ib, ia, rule["minDays"], rule["gapQuanta"])

    closing = eGlobCycle.GetClosingTypeMeeting()
    if closing:
        prev = None
        for c in order:
            if prev is not None and (closing, prev) in by_key:
                for i, m in enumerate(M):
                    if m["cycleMeeting"] == c:
                        add(by_key[(closing, prev)], i, 0, 0)
            prev = c

    out = []
    for (b, a), (min_days, gap) in pairs.items():
        # statically satisfied: the windows are so far apart that it can never be violated
        if M[a]["lo"] - M[b]["hi"] >= max(min_days, 1):
            continue
        out.append((b, a, min_days, gap))
    return out


def _meeting_day_bounds(
    client: cClient, m_obj: cMeeting, glob_cycle: cGlobCycle, n_days: int
) -> tuple[int, int]:
    c_min = max(0, client.GetMinDayD0())
    c_max = min(n_days - 1, client.GetMaxDayD0())
    r_min = glob_cycle.GetRangeMinByCycle(m_obj.GetCycle())
    r_max = glob_cycle.GetRangeMaxByCycle(m_obj.GetCycle())
    lo = max(0, min(n_days - 1, c_min + r_min))
    hi = max(lo, min(n_days - 1, c_max + r_max))
    return lo, hi


def hFindResourceSaturation(
    eClients: list[cClient],
    eResources: list[cResource],
    eGlobMeetingResourcesLink: cGlobMeetingResourcesLink,
    eGlobCycle: cGlobCycle,
    n_days: int,
    n_quanta: int,
    n_days_week: int,
    quantum_minutes: int,
    max_reported: int = 5,
) -> list[dict]:
    """
    Cheap necessary condition (R11: if there is no solution, report the cause).
    For every resource type and every period [a, b] of calendar days: the meetings that can
    ONLY happen inside that period need (sum of their lengths) quanta of that resource, and the
    units can offer at most (their available quanta in those days). If the demand is higher
    than the capacity there is no valid schedule, and there is no need to run the solver.
    """
    conflicts = []
    for resource in eResources:
        items = []  # (lo, hi, length) of every meeting that uses this resource type
        for client in eClients:
            for mo in client.GetMeetings():
                if eGlobMeetingResourcesLink.IsResourceUsedOnMeeting(resource.GetType(), mo.GetType()):
                    lo, hi = _meeting_day_bounds(client, mo, eGlobCycle, n_days)
                    items.append((lo, hi, mo.GetLengthQuanta()))
        if not items:
            continue
        weekly_units = [
            [str(x).strip() for x in inst.GetSchedules()] for inst in resource.GetInstances()
        ]

        def capacity(a: int, b: int) -> int:
            total = 0
            for weekly in weekly_units:
                for d in range(a, b + 1):
                    wd = d % n_days_week
                    total += weekly[wd].count("1") if wd < len(weekly) else n_quanta
            return total

        for a in sorted({lo for lo, _, _ in items}):
            for b in sorted({hi for _, hi, _ in items}):
                if b < a:
                    continue
                demand = sum(L for lo, hi, L in items if lo >= a and hi <= b)
                if demand == 0:
                    continue
                cap = capacity(a, b)
                if demand > cap:
                    conflicts.append(
                        {
                            "resource": resource.GetType(),
                            "fromDay": a,
                            "toDay": b,
                            "neededMinutes": demand * quantum_minutes,
                            "availableMinutes": cap * quantum_minutes,
                        }
                    )
    conflicts.sort(key=lambda c: c["availableMinutes"] - c["neededMinutes"])
    return conflicts[:max_reported]


# === VARIABLES & CONSTRAINTS ===


def defVMeetingByUser(
    model: cp_model.CpModel,
    eClient: cClient,
    eResources: list[cResource],
    eGlobMeetingResourcesLink: cGlobMeetingResourcesLink,
    eGlobCycle: cGlobCycle,
    n_days: int,
    n_quanta: int,
):
    clientId = eClient.GetId()
    eMeetings = eClient.GetMeetings()
    out = []
    for t, mo in enumerate(eMeetings):
        lo, hi = _meeting_day_bounds(eClient, mo, eGlobCycle, n_days)
        L = mo.GetLengthQuanta()
        day = model.NewIntVar(lo, hi, f"M-day_{clientId}#{t}")
        start = model.NewIntVar(0, n_quanta - L, f"M-start_{clientId}#{t}")
        T = model.NewIntVar(lo * n_quanta, hi * n_quanta + n_quanta - L, f"M-T_{clientId}#{t}")
        model.Add(T == day * n_quanta + start)
        interval = model.NewFixedSizeIntervalVar(T, L, f"M-int_{clientId}#{t}")

        resourceUsed = []
        for r in range(len(eResources)):
            if not eGlobMeetingResourcesLink.IsResourceUsedOnMeeting(
                eResources[r].GetType(), mo.GetType()
            ):
                resourceUsed.append(None)  # this meeting does not use this resource type
            elif len(eResources[r].GetInstances()) == 1:
                resourceUsed.append(0)  # single unit: index is always 0
            else:
                resourceUsed.append(
                    model.NewIntVar(0, len(eResources[r].GetInstances()) - 1, f"M-r_{r}_{clientId}#{t}")
                )
        out.append(
            {
                "meetingUniqueId": mo.GetId(),
                "typeMeeting": mo.GetType(),
                "clientId": clientId,
                "cycleMeeting": mo.GetCycle(),
                "length": L,
                "lo": lo,
                "hi": hi,
                "day": day,
                "start": start,
                "T": T,
                "interval": interval,
                "resourceUsed": resourceUsed,
                "resourceCandidates": [None] * len(eResources),
                "resourceIntervals": [None] * len(eResources),  # r -> {unit: optional interval}
            }
        )
    return out


def defVClients(model: cp_model.CpModel, eClients: list[cClient]):
    return [
        {"d0": model.NewIntVar(c.GetMinDayD0(), c.GetMaxDayD0(), f"C-d0#{t}")}
        for t, c in enumerate(eClients)
    ]


def cnstMeetingDayUserCannotBeDispersedOnDay(model, M):
    # By construction: a meeting is one block [start, start + length), so it can never be
    # dispersed on the day. Nothing to add.
    return


def cnstMeetingDayUserHasTheCorrectLenght(model, M, eMeetings, n_quanta):
    # The length is a constant and 0 <= start <= n_quanta - length is the domain of "start"
    # (set in defVMeetingByUser), so the whole block always fits inside the day.
    return


def cnstMeetingD0StartOnUserRange(model, C, eClient):
    # Domain of d0 is already [minDayD0, maxDayD0] (set in defVClients).
    return


def cnstMeetingsHasToBeInsideTherangeSaidByTheCycleForEachClient(model, M, C, eGlobCycles):
    for m in M:
        model.AddLinearConstraint(
            m["day"] - C["d0"],
            eGlobCycles.GetRangeMinByCycle(m["cycleMeeting"]),
            eGlobCycles.GetRangeMaxByCycle(m["cycleMeeting"]),
        )


def cnstD0MustBeSameDayAsAGivenMeetingFirstCycle(model, M, C, eGlobCycles):
    for m in M:
        if (
            m["typeMeeting"] == eGlobCycles.GetAnchorTypeMeeting()
            and m["cycleMeeting"] == eGlobCycles.GetAnchorCycleMeeting()
        ):
            model.Add(C["d0"] == m["day"])


def cnstMeetingSpacedDaysAfter(model, M, eMeetings, eGlobMeeting, eGlobCycle, dependency_pairs=None):
    # Order dependencies by day: after >= before + min_days (reports ready, visit order, ...)
    if dependency_pairs is None:
        dependency_pairs = hBuildDependencyPairs(M, eGlobMeeting, eGlobCycle)
    for b, a, min_days, gap in dependency_pairs:
        model.Add(M[a]["day"] >= M[b]["day"] + min_days)


def cnstMeetingSpacedQuantaSameDay(model, M, eMeetings, eGlobMeeting, eGlobCycle, dependency_pairs=None):
    # Same-day ordering for dependencies that permit a zero-day gap.
    if dependency_pairs is None:
        dependency_pairs = hBuildDependencyPairs(M, eGlobMeeting, eGlobCycle)
    for b, a, min_days, gap in dependency_pairs:
        if min_days != 0:
            continue
        if gap == 0:
            # with a zero gap "same day -> start after end" and "day after" collapse into a
            # single constraint on the absolute time
            model.Add(M[a]["T"] >= M[b]["T"] + M[b]["length"])
        else:
            same = model.NewBoolVar(f"same_{M[a]['meetingUniqueId']}_{M[b]['meetingUniqueId']}")
            model.Add(M[a]["day"] == M[b]["day"]).OnlyEnforceIf(same)
            model.Add(M[a]["day"] > M[b]["day"]).OnlyEnforceIf(same.Not())
            model.Add(M[a]["start"] >= M[b]["start"] + M[b]["length"] + gap).OnlyEnforceIf(same)


def cnstMeetingsMustBeOnDifferentDays(model, M, eGlobMeeting):
    # e.g. PET amiloide (A06) and PET tau (A07) cannot be on the same day (R06)
    by_key = {(m["typeMeeting"], m["cycleMeeting"]): m for m in M}
    present = {m["cycleMeeting"] for m in M}
    for rule in eGlobMeeting.GetDependencyRules():
        if rule["kind"] != "differentDay":
            continue
        cycles = sorted(present) if rule["cycles"] == "*" else rule["cycles"]
        for c in cycles:
            a, b = by_key.get((rule["a"], c)), by_key.get((rule["b"], c))
            if a is not None and b is not None and hWindowsIntersect(a, b):
                model.Add(a["day"] != b["day"])


def cnstClientCannotBeOnTwoMeetingsAtOnce(model, M):
    # One global constraint instead of one disjunction for every pair of meetings.
    model.AddNoOverlap([m["interval"] for m in M])


def cnstMeetingInsideHoursAllowedForClient(model, M, eClient, n_quanta, n_days_week=5):
    weekly = [str(x).strip() for x in eClient.schedule_days]
    for m in M:
        dom = hStartDomainByWeeklyAvailability(
            m["lo"], m["hi"], weekly, m["length"], n_quanta, n_days_week
        )
        model.AddLinearExpressionInDomain(m["T"], dom)


def cnstMeetingSetsAsUsedOnOfTheTypesOfResourcesAndSetsTheIdOnTheMeeting(
    model, M, eResource, n_quanta, n_days_week
):
    """
    Single unit resource: its weekly availability is a domain of T.
    Several units: one optional interval per candidate unit (exactly one is chosen), each with
    the availability domain of that unit, and resourceUsed = index of the chosen unit.
    """
    for m in M:
        for r, resource in enumerate(eResource):
            var = m["resourceUsed"][r]
            if var is None:
                continue
            instances = resource.GetInstances()
            candidates = hPossibleResourceUnits(m, resource, n_days_week)
            m["resourceCandidates"][r] = candidates
            if not candidates:
                model.AddBoolOr([])  # impossible
                continue

            def unit_domain(unit_idx):
                weekly = [str(x).strip() for x in instances[unit_idx].GetSchedules()]
                return hStartDomainByWeeklyAvailability(
                    m["lo"], m["hi"], weekly, m["length"], n_quanta, n_days_week
                )

            if len(instances) == 1:
                model.AddLinearExpressionInDomain(m["T"], unit_domain(0))
                continue

            lits, optional = [], {}
            for u in candidates:
                lit = model.NewBoolVar(f"M-use_{m['meetingUniqueId']}_{r}_{u}")
                lits.append((u, lit))
                optional[u] = model.NewOptionalFixedSizeIntervalVar(
                    m["T"], m["length"], lit, f"M-oint_{m['meetingUniqueId']}_{r}_{u}"
                )
                model.AddLinearExpressionInDomain(m["T"], unit_domain(u)).OnlyEnforceIf(lit)
            model.AddExactlyOne([lit for _, lit in lits])
            model.Add(var == sum(u * lit for u, lit in lits))
            m["resourceIntervals"][r] = optional


def cnstSameResourcesCannotBeConsumedByDiffMeetings(model, MTotal, eResource):
    """A unit of a resource cannot be used by two meetings at the same time (any client)."""
    for r, resource in enumerate(eResource):
        n_units = len(resource.GetInstances())
        meetings = [m for cm in MTotal for m in cm if m["resourceUsed"][r] is not None]
        if n_units == 1:
            model.AddNoOverlap([m["interval"] for m in meetings])
            continue
        for u in range(n_units):
            ints = [m["resourceIntervals"][r][u] for m in meetings
                    if m["resourceIntervals"][r] and u in m["resourceIntervals"][r]]
            if len(ints) > 1:
                model.AddNoOverlap(ints)


def cnstClientMeetingsShouldBeLessThanMaximum(model, M, eClient, quantum_minutes):
    # Minutes of meetings on the same day <= maximum of the client.
    # Modelled as a cumulative on the DAY axis: each meeting is an interval [day, day + 1)
    # that consumes its minutes, and the capacity is the daily maximum. No boolean per
    # (meeting, day) is needed, which keeps the model small.
    max_min = eClient.GetMaxTimeMeetingDay()
    if sum(m["length"] * quantum_minutes for m in M) <= max_min:
        return
    intervals = [
        model.NewFixedSizeIntervalVar(m["day"], 1, f"day-int_{m['meetingUniqueId']}") for m in M
    ]
    model.AddCumulative(intervals, [m["length"] * quantum_minutes for m in M], max_min)


def cnstIdenticalClientsOrderedByD0(model, CTotal, MTotal, eClients):
    # Symmetry breaking: identical clients are interchangeable, so force an order on d0.
    for c in range(1, len(eClients)):
        a, b = eClients[0], eClients[c]
        same = (
            [str(x).strip() for x in a.schedule_days] == [str(x).strip() for x in b.schedule_days]
            and [m.GetId().split(":", 1)[1] for m in a.GetMeetings()]
            == [m.GetId().split(":", 1)[1] for m in b.GetMeetings()]
            and a.GetMinDayD0() == b.GetMinDayD0()
            and a.GetMaxDayD0() == b.GetMaxDayD0()
            and a.GetMaxTimeMeetingDay() == b.GetMaxTimeMeetingDay()
        )
        if same:
            model.Add(CTotal[c - 1]["d0"] <= CTotal[c]["d0"])


def _parse_hhmm_minutes(hhmm: str) -> int:
    parts = hhmm.strip().split(":")
    if len(parts) != 2:
        raise ValueError(f"Invalid time format '{hhmm}', expected 'HH:MM'")
    hours, minutes = int(parts[0]), int(parts[1])
    return hours * 60 + minutes


def _expected_quanta_from_window(
    start_time: str, end_time: str, quantum_minutes: int
) -> int:
    if quantum_minutes <= 0:
        raise ValueError("quantum_minutes must be > 0")
    start_m = _parse_hhmm_minutes(start_time)
    end_m = _parse_hhmm_minutes(end_time)
    span_minutes = end_m - start_m
    if span_minutes <= 0 or span_minutes % quantum_minutes != 0:
        raise ValueError(
            f"Time window {start_time}-{end_time} ({span_minutes} min) is not divisible by {quantum_minutes}m"
        )
    return span_minutes // quantum_minutes

CYCLE_INDEX_MAP = {
    "S": 0,
    "B": 1,
    "W4": 2,
    "W8": 3,
    "W12": 4,
    "W16": 5,
    "W20": 6,
    "W24": 7,
}


def _to_cycle_int(cycle_val: str | int, fallback_idx: int = 0) -> int:
    if isinstance(cycle_val, int):
        return cycle_val
    s = str(cycle_val).strip()
    if s.isdigit():
        return int(s)
    if s in CYCLE_INDEX_MAP:
        return CYCLE_INDEX_MAP[s]
    return fallback_idx

def solve_schedule(
    json_source: str | dict,
    start_time: str = "08:00",
    end_time: str = "15:00",
    start_date: str = "2027-01-04",
    days: list[str] | None = None,
    time_limit: float | None = None,
    num_workers: int | None = None,
) -> dict:
    eClients, eResources, glob_cycle, glob_meeting, glob_links = parse_problem_from_json(
        json_source
    )

    n_days_week = len(days) if days else 5
    quantum_minutes = glob_meeting.GetQuantumMinutes()

    try:
        expected_quanta = _expected_quanta_from_window(
            start_time, end_time, quantum_minutes
        )
    except ValueError as exc:
        return {"status": "error", "error": str(exc), "clients": []}

    for client in eClients:
        for d_idx, sched_str in enumerate(client.schedule_days):
            actual_len = len(str(sched_str).strip())
            if actual_len != expected_quanta:
                return {
                    "status": "error",
                    "error": (
                        f"Client '{client.GetId()}' day {d_idx} schedule length is "
                        f"{actual_len}, expected {expected_quanta} for {start_time}-{end_time} "
                        f"with {quantum_minutes}m quanta."
                    ),
                    "clients": [],
                }

    for res in eResources:
        for unit in res.GetInstances():
            for d_idx, sched_str in enumerate(unit.GetSchedules()):
                actual_len = len(str(sched_str).strip())
                if actual_len != expected_quanta:
                    return {
                        "status": "error",
                        "error": (
                            f"Resource '{res.GetType()}' unit '{unit.GetId()}' day {d_idx} "
                            f"schedule length is {actual_len}, expected {expected_quanta} for "
                            f"{start_time}-{end_time} with {quantum_minutes}m quanta."
                        ),
                        "clients": [],
                    }
    n_quanta = expected_quanta

    max_d0 = max(c.GetMaxDayD0() for c in eClients)
    max_range = max(
        glob_cycle.GetRangeMaxByCycle(m.GetCycle())
        for c in eClients for m in c.GetMeetings()
    )
    n_days = max_d0 + max_range + 1

    # Saturation pre-check: no solver needed when a resource cannot cover the mandatory demand
    conflicts = hFindResourceSaturation(
        eClients, eResources, glob_links, glob_cycle, n_days, n_quanta, n_days_week, quantum_minutes
    )
    if conflicts:
        for c in conflicts:
            print(
                f"CONFLICT {c['resource']} days {c['fromDay']}-{c['toDay']}: needs "
                f"{c['neededMinutes']} min, available {c['availableMinutes']} min"
            )
        return {
            "status": "unsat",
            "solveTimeSeconds": 0.0,
            "start": start_time,
            "end": end_time,
            "quantumMinutes": quantum_minutes,
            "startDate": start_date,
            "days": days if days is not None else [],
            "resourceTypes": [r.GetType() for r in eResources],
            "clients": [],
            "conflicts": conflicts,
        }

    model = cp_model.CpModel()

    CTotal = defVClients(model, eClients)
    MTotal = [
        defVMeetingByUser(model, client, eResources, glob_links, glob_cycle, n_days, n_quanta)
        for client in eClients
    ]

    for c_idx, client in enumerate(eClients):
        C_var = CTotal[c_idx]
        M_var = MTotal[c_idx]
        m_objs = client.GetMeetings()

        cnstMeetingD0StartOnUserRange(model, C_var, client)
        cnstMeetingsHasToBeInsideTherangeSaidByTheCycleForEachClient(
            model, M_var, C_var, glob_cycle
        )

        cnstD0MustBeSameDayAsAGivenMeetingFirstCycle(model, M_var, C_var, glob_cycle)
        cnstMeetingDayUserCannotBeDispersedOnDay(model, M_var)
        cnstMeetingDayUserHasTheCorrectLenght(model, M_var, m_objs, n_quanta)
        dependency_pairs = hBuildDependencyPairs(M_var, glob_meeting, glob_cycle)
        cnstMeetingSpacedDaysAfter(
            model, M_var, m_objs, glob_meeting, glob_cycle, dependency_pairs
        )
        cnstMeetingSpacedQuantaSameDay(
            model, M_var, m_objs, glob_meeting, glob_cycle, dependency_pairs
        )
        cnstMeetingsMustBeOnDifferentDays(model, M_var, glob_meeting)
        cnstClientCannotBeOnTwoMeetingsAtOnce(model, M_var)
        cnstMeetingInsideHoursAllowedForClient(model, M_var, client, n_quanta, n_days_week)
        cnstMeetingSetsAsUsedOnOfTheTypesOfResourcesAndSetsTheIdOnTheMeeting(
            model, M_var, eResources, n_quanta, n_days_week
        )
        cnstClientMeetingsShouldBeLessThanMaximum(model, M_var, client, quantum_minutes)

    cnstSameResourcesCannotBeConsumedByDiffMeetings(model, MTotal, eResources)
    cnstIdenticalClientsOrderedByD0(model, CTotal, MTotal, eClients)

    print("STAGE 1 COMPLETE")

    solver = cp_model.CpSolver()
    # more workers than real cores only slows CP-SAT down
    solver.parameters.num_workers = num_workers or min(8, os.cpu_count() or 1)
    if time_limit:
        solver.parameters.max_time_in_seconds = float(time_limit)

    result_clients = []
    solve_started = time.perf_counter()
    cp_status = solver.Solve(model)
    solve_elapsed = time.perf_counter() - solve_started
    print(f"CP-SAT solving time: {solve_elapsed:.3f}s ({solver.StatusName(cp_status)})")

    if cp_status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        status = "sat"
    elif cp_status == cp_model.INFEASIBLE:
        status = "unsat"
    else:
        status = "unknown"

    if status == "sat":
        def ev(x):
            return x if isinstance(x, int) else solver.Value(x)

        for c_idx, client in enumerate(eClients):
            M_var = MTotal[c_idx]
            out_meetings = []
            d0_val = ev(CTotal[c_idx]["d0"])
            print(f"Client {client.GetId()} ({client.GetName()}) d0 = {d0_val}")

            for m_i, m_obj in enumerate(client.GetMeetings()):
                day_val = ev(M_var[m_i]["day"])
                start_val = ev(M_var[m_i]["start"])
                quanta_out = list(range(start_val, start_val + M_var[m_i]["length"]))
                resources_out = [
                    ev(M_var[m_i]["resourceUsed"][r_i])
                    if M_var[m_i]["resourceUsed"][r_i] is not None
                    else -1
                    for r_i in range(len(eResources))
                ]
                out_meetings.append(
                    {
                        "day": day_val,
                        "quanta": quanta_out,
                        "type": m_obj.GetType(),
                        "cycle": _to_cycle_int( m_obj.GetCycle(), fallback_idx=m_i),
                        "resources": resources_out,
                    }
                )
            result_clients.append(
                {
                    "id": client.GetId(),
                    "name": client.GetName(),
                    "meetings": out_meetings,
                }
            )

    return {
        "status": status,
        "solveTimeSeconds": round(solve_elapsed, 3),
        "start": start_time,
        "end": end_time,
        "quantumMinutes": quantum_minutes,
        "startDate": start_date,
        "days": days if days is not None else [],
        "resourceTypes": [r.GetType() for r in eResources],
        "clients": result_clients,
    }


def _run_(data : dict):
    s = solve_schedule(data)
    return s 