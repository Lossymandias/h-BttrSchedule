import json
import math
from projDefinition import (
    cClient,
    cGlobCycle,
    cGlobMeeting,
    cGlobMeetingResourcesLink,
    cMeeting,
    cResource,
    cUnitResource,
)


def _normalize_cycles(value) -> list[str] | str:
    if value is None or value == "*":
        return "*"
    if isinstance(value, str):
        return [value]
    return [str(x) for x in value]


def _normalize_dependency_rule(raw: dict) -> dict:
    kind = str(raw.get("kind", "precedence"))
    cycles = _normalize_cycles(raw.get("cycles", "*"))
    if kind == "precedence":
        before, after = str(raw["before"]), str(raw["after"])
        if before == "*" and after == "*":
            raise ValueError('A dependency rule cannot have "*" on both sides.')
        return {
            "kind": kind,
            "before": before,
            "after": after,
            "cycles": cycles,
            "minDays": int(raw.get("minDays", 0)),
            "gapQuanta": int(raw.get("gapQuanta", 0)),
        }
    if kind == "differentDay":
        return {"kind": kind, "a": str(raw["a"]), "b": str(raw["b"]), "cycles": cycles}
    raise ValueError(f'Unknown dependency kind "{kind}".')


def parse_problem_from_json(json_source: str | dict):
    data = json.loads(json_source) if isinstance(json_source, str) else json_source
    if not isinstance(data, dict):
        raise ValueError("JSON root must be an object.")

    # --- Global cycle config ---
    cycle_cfg = data.get("cycles", {})
    ranges_min: dict[str, int] = {}
    ranges_max: dict[str, int] = {}
    if isinstance(cycle_cfg, dict):
        for cid, bounds in cycle_cfg.get("ranges", {}).items():
            if "min" in bounds:
                ranges_min[str(cid)] = int(bounds["min"])
            if "max" in bounds:
                ranges_max[str(cid)] = int(bounds["max"])
        glob_cycle = cGlobCycle(
            ranges_min=ranges_min,
            ranges_max=ranges_max,
            anchor_type_meeting=cycle_cfg.get("anchorTypeMeeting", ""),
            anchor_cycle_meeting=cycle_cfg.get("anchorCycleMeeting", ""),
            quanta_per_day=cycle_cfg.get("quantaPerDay", 144),
            report_ready_quantum=cycle_cfg.get("reportReadyQuantum", 48),
            order=[str(x) for x in cycle_cfg.get("order", [])],
            closing_type_meeting=cycle_cfg.get("closingTypeMeeting", ""),
        )
    else:
        glob_cycle = cGlobCycle()

    # --- Global meeting config ---
    meeting_cfg = data.get("meetings", {})
    quantum_minutes = int(meeting_cfg.get("quantumMinutes", 10))
    index_by_type: dict[str, int] = {}
    type_durations_minutes: list[int] = []
    for idx, t_item in enumerate(meeting_cfg.get("types", [])):
        t_id = str(t_item["id"])
        index_by_type[t_id] = idx
        type_durations_minutes.append(int(t_item.get("durationMinutes", quantum_minutes)))

    delay_quantum_same_day: dict[str, list[int]] = {}
    delay_quantum_same_day_by_idx: dict[tuple[str, int], int] = {}
    dep_meeting_same_cycle: dict[str, list[int]] = {}
    delay_dep_meeting_same_cycle: dict[str, list[int]] = {}
    delay_dep_by_idx: dict[tuple[str, int], int] = {}
    dependency_rules: list[dict] = []

    deps_cfg = meeting_cfg.get("dependencies", {})
    if isinstance(deps_cfg, list):
        # new format: list of rules by meeting type / cycle
        dependency_rules = [_normalize_dependency_rule(r) for r in deps_cfg]
    else:
        # legacy format: dict keyed by meeting id, with index based targets
        for m_id, d_item in deps_cfg.items():
            m_key = str(m_id)
            delay_quantum_same_day[m_key] = [
                int(x) for x in d_item.get("sameDayQuantumTargets", [])
            ]
            for om_idx, gap_q in d_item.get("sameDayQuantumDelays", {}).items():
                delay_quantum_same_day_by_idx[(m_key, int(om_idx))] = int(gap_q)

            dep_meeting_same_cycle[m_key] = [
                int(x) for x in d_item.get("sameCycleTargets", [])
            ]
            delay_dep_meeting_same_cycle[m_key] = [
                int(x) for x in d_item.get("sameCycleDelays", [])
            ]
            for om_idx, delay_d in d_item.get("sameCycleDelayByIdx", {}).items():
                delay_dep_by_idx[(m_key, int(om_idx))] = int(delay_d)

    glob_meeting = cGlobMeeting(
        quantum_minutes=quantum_minutes,
        index_by_type=index_by_type,
        type_durations_minutes=type_durations_minutes,
        delay_quantum_same_day=delay_quantum_same_day,
        delay_quantum_same_day_by_idx=delay_quantum_same_day_by_idx,
        dep_meeting_same_cycle=dep_meeting_same_cycle,
        delay_dep_meeting_same_cycle=delay_dep_meeting_same_cycle,
        delay_dep_by_idx=delay_dep_by_idx,
        dependency_rules=dependency_rules,
    )

    # --- Global resource links ---
    link_cfg = data.get("resourceLinks", {})
    if isinstance(link_cfg, dict) and "pairs" in link_cfg:
        links = {
            (str(pair["resourceId"]), str(pair["meetingId"]))
            for pair in link_cfg.get("pairs", [])
        }
        glob_links = cGlobMeetingResourcesLink(
            links=links,
            same_type_gap_quanta=link_cfg.get("sameTypeGapQuanta", 1),
            diff_type_gap_quanta=link_cfg.get("diffTypeGapQuanta", 2),
        )
    else:
        glob_links = cGlobMeetingResourcesLink(links=None)

    # --- Resources ---
    raw_resources = data.get("resources", [])
    max_res_len = max(
        [
            len(str(day_str).strip())
            for r_item in raw_resources
            for inst_item in r_item.get("instances", [])
            for day_str in inst_item.get("schedules", [])
        ]
        + [1]
    )

    eResources: list[cResource] = []
    for r_idx, r_item in enumerate(raw_resources):
        r_type = str(r_item["type"])
        units: list[cUnitResource] = []
        for u_idx, inst_item in enumerate(r_item.get("instances", [])):
            unit_id = str(inst_item.get("id", f"{r_type}_{u_idx}"))
            units.append(
                cUnitResource(
                    unit_id=unit_id,
                    schedules=inst_item.get("schedules", []),
                    pad_width=max_res_len,
                )
            )
        eResources.append(cResource(r_type, units))

    # --- Clients & per-client meetings ---
    eClients: list[cClient] = []
    for item in data.get("clients", []):
        client_id = str(item.get("id", item.get("client_id", f"client_{len(eClients)}")))
        seen_type_cycle: set[tuple[str, str]] = set()
        parsed_meetings: list[cMeeting] = []

        for m_item in item.get("meetings", []):
            m_type = str(m_item["type"])
            m_cycle = str(m_item["cycle"])
            key = (m_type, m_cycle)
            if key in seen_type_cycle:
                raise ValueError(
                    f'Duplicate meeting type "{m_type}" and cycle "{m_cycle}" for client "{client_id}".'
                )
            seen_type_cycle.add(key)

            t_idx = index_by_type.get(m_type)
            if t_idx is not None and t_idx < len(type_durations_minutes):
                q_len = max(1, math.ceil(type_durations_minutes[t_idx] / quantum_minutes))
            else:
                q_len = int(m_item.get("lengthQuanta", 1))

            parsed_meetings.append(
                cMeeting(
                    meeting_type=m_type,
                    cycle=m_cycle,
                    client_id=client_id,
                    label=m_item.get("id", m_item.get("label")),
                    length_quanta=q_len,
                )
            )

        eClients.append(
            cClient(
                client_id=client_id,
                name=item.get("name", client_id),
                min_day_d0=item["minDayD0"],
                max_day_d0=item["maxDayD0"],
                schedule_days=item["schedule"],
                max_time_meeting_day=item["maxTimeMeetingDay"],
                meetings=parsed_meetings,
                companion_schedule_days=item.get("companionSchedule"),
            )
        )

    return eClients, eResources, glob_cycle, glob_meeting, glob_links