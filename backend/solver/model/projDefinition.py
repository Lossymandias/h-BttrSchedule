from z3 import Array, BitVecSort, BitVecVal, IntSort, Store


class cUnitResource:
    def __init__(self, unit_id: str, schedules: list[str], pad_width: int | None = None):
        self.unit_id = str(unit_id)
        self.schedules = [str(s).strip() for s in schedules]
        self.pad_width = pad_width

    def GetId(self) -> str:
        return self.unit_id

    def GetSchedules(self) -> list[str]:
        return list(self.schedules)

    def GetSchedulesBitVecVal(self, width: int | None = None) -> list[BitVecVal]:
        if not self.schedules:
            return []
        target_width = (
            width
            if width is not None
            else (
                self.pad_width
                if self.pad_width is not None
                else max(len(s) for s in self.schedules)
            )
        )
        target_width = max(1, target_width)
        return [
            BitVecVal(int(s.ljust(target_width, "0"), 2), target_width)
            for s in self.schedules
        ]


class cResource:
    def __init__(self, resource_type: str, instances: list[cUnitResource] | None = None):
        self.resource_type = str(resource_type)
        self.instances: list[cUnitResource] = list(instances) if instances is not None else []

    def GetType(self) -> str:
        return self.resource_type

    def GetInstances(self) -> list[cUnitResource]:
        return list(self.instances)


class cMeeting:
    def __init__(
        self,
        meeting_type: str,
        cycle: str,
        client_id: str | None = None,
        label: str | None = None,
        length_quanta: int = 1,
    ):
        self.meeting_type = str(meeting_type)
        self.cycle = str(cycle)
        self.client_id = str(client_id) if client_id is not None else None
        self.label = str(label) if label is not None else None
        self.length_quanta = int(length_quanta)

    def GetType(self) -> str:
        return self.meeting_type

    def GetCycle(self) -> str:
        return self.cycle

    def GetId(self) -> str:
        base = f"{self.meeting_type}_{self.cycle}"
        if self.client_id:
            return f"{self.client_id}:{base}"
        return base

    def GetLengthQuanta(self) -> int:
        return self.length_quanta


class cClient:
    def __init__(
        self,
        client_id: str,
        min_day_d0: int,
        max_day_d0: int,
        schedule_days: list[str],
        max_time_meeting_day: int,
        meetings: list[cMeeting] | None = None,
        name: str | None = None,
        companion_schedule_days: list[str] | None = None,
    ):
        self.client_id = str(client_id)
        self.name = str(name) if name is not None else str(client_id)
        self.min_day_d0 = int(min_day_d0)
        self.max_day_d0 = int(max_day_d0)
        self.schedule_days = [str(s).strip() for s in schedule_days]
        self.max_time_meeting_day = int(max_time_meeting_day)
        self.meetings: list[cMeeting] = list(meetings) if meetings is not None else []
        self.companion_schedule_days = (
            [str(s).strip() for s in companion_schedule_days]
            if companion_schedule_days is not None
            else None
        )

    def GetId(self) -> str:
        return self.client_id

    def GetName(self) -> str:
        return self.name

    def GetMinDayD0(self) -> int:
        return self.min_day_d0

    def GetMaxDayD0(self) -> int:
        return self.max_day_d0

    def GetMaxTimeMeetingDay(self) -> int:
        return self.max_time_meeting_day

    def GetMeetings(self) -> list[cMeeting]:
        return list(self.meetings)

    def _effective_day_bits(self, day_idx: int, width: int) -> str:
        raw = self.schedule_days[day_idx]
        if self.companion_schedule_days is not None and day_idx < len(self.companion_schedule_days):
            comp = self.companion_schedule_days[day_idx].ljust(width, "0")
            raw_padded = raw.ljust(width, "0")
            return "".join(
                "1" if (c == "1" and a == "1") else "0"
                for c, a in zip(raw_padded, comp)
            )
        return raw.ljust(width, "0")

    def GetZ3ArrayNegatedSchedule(self):
        if not self.schedule_days:
            return Array(f"neg_sched_{self.client_id}", IntSort(), BitVecSort(1))

        width = max(
            [len(s) for s in self.schedule_days]
            + ([len(s) for s in self.companion_schedule_days] if self.companion_schedule_days else [1])
        )
        width = max(1, width)
        mask_all_ones = (1 << width) - 1

        arr = Array(f"neg_sched_{self.client_id}", IntSort(), BitVecSort(width))
        for d in range(len(self.schedule_days)):
            bits = self._effective_day_bits(d, width)
            avail_val = int(bits, 2)
            negated_val = (~avail_val) & mask_all_ones
            arr = Store(arr, d, BitVecVal(negated_val, width))

        return arr


class cGlobCycle:
    def __init__(
        self,
        ranges_min: dict[str, int] | None = None,
        ranges_max: dict[str, int] | None = None,
        anchor_type_meeting: str = "",
        anchor_cycle_meeting: str = "",
        quanta_per_day: int = 144,
        report_ready_quantum: int = 48,
        order: list[str] | None = None,
        closing_type_meeting: str = "",
    ):
        self.ranges_min = ranges_min or {}
        self.ranges_max = ranges_max or {}
        self.anchor_type_meeting = str(anchor_type_meeting)
        self.anchor_cycle_meeting = str(anchor_cycle_meeting)
        self.quanta_per_day = int(quanta_per_day)
        self.report_ready_quantum = int(report_ready_quantum)
        # order of the visits (S, B, W4, ...). Defaults to the order of the ranges.
        self.order = list(order) if order else list(self.ranges_min.keys())
        # type of meeting that closes a visit (A10): the next visit starts after it
        self.closing_type_meeting = str(closing_type_meeting)

    def GetRangeMinByCycle(self, cycleId: str) -> int:
        return self.ranges_min.get(str(cycleId), 0)

    def GetRangeMaxByCycle(self, cycleId: str) -> int:
        return self.ranges_max.get(str(cycleId), 100)

    def GetAnchorTypeMeeting(self) -> str:
        return self.anchor_type_meeting

    def GetAnchorCycleMeeting(self) -> str:
        return self.anchor_cycle_meeting

    def GetQuantaPerDay(self) -> int:
        return self.quanta_per_day

    def GetReportReadyQuantum(self) -> int:
        return self.report_ready_quantum

    def GetCycleOrder(self) -> list[str]:
        return list(self.order)

    def GetClosingTypeMeeting(self) -> str:
        return self.closing_type_meeting


class cGlobMeeting:
    def __init__(
        self,
        quantum_minutes: int = 10,
        index_by_type: dict[str, int] | None = None,
        type_durations_minutes: list[int] | None = None,
        delay_quantum_same_day: dict[str, list[int]] | None = None,
        delay_quantum_same_day_by_idx: dict[tuple[str, int], int] | None = None,
        dep_meeting_same_cycle: dict[str, list[int]] | None = None,
        delay_dep_meeting_same_cycle: dict[str, list[int]] | None = None,
        delay_dep_by_idx: dict[tuple[str, int], int] | None = None,
        dependency_rules: list[dict] | None = None,
    ):
        self.quantum_minutes = int(quantum_minutes)
        self.index_by_type = index_by_type or {}
        self.type_durations_minutes = type_durations_minutes or []
        self.delay_quantum_same_day = delay_quantum_same_day or {}
        self.delay_quantum_same_day_by_idx = delay_quantum_same_day_by_idx or {}
        self.dep_meeting_same_cycle = dep_meeting_same_cycle or {}
        self.delay_dep_meeting_same_cycle = delay_dep_meeting_same_cycle or {}
        self.delay_dep_by_idx = delay_dep_by_idx or {}
        # rule based dependencies between meetings (by type / cycle, not by index)
        self.dependency_rules = dependency_rules or []

    def GetQuantumMinutes(self) -> int:
        return self.quantum_minutes

    def GetIndexByType(self, typeId: str) -> int:
        return self.index_by_type.get(typeId, 0)

    def GetWeightTypeMeetings(self) -> list[int]:
        import math

        return [
            math.ceil(mins / self.quantum_minutes)
            for mins in self.type_durations_minutes
        ]

    def GetLengthQuantaByType(self, typeId: str) -> int:
        import math

        idx = self.index_by_type.get(typeId)
        if idx is None or idx >= len(self.type_durations_minutes):
            return 1
        return max(1, math.ceil(self.type_durations_minutes[idx] / self.quantum_minutes))

    def GetDelayQuantamMeetingsSameDay(self, idMeeting: str) -> list[int]:
        return self.delay_quantum_same_day.get(idMeeting, [])

    def GetDelayQuantumDependencySameDayByIdx(self, idMeeting: str, idx: int) -> int:
        return self.delay_quantum_same_day_by_idx.get((idMeeting, idx), 0)

    def GetDependencyMeetingSameCycle(self, idMeeting: str) -> list[int]:
        return self.dep_meeting_same_cycle.get(idMeeting, [])

    def GetDelayDependencyMeetingSameCycle(self, idMeeting: str) -> list[int]:
        return self.delay_dep_meeting_same_cycle.get(idMeeting, [])

    def GetDelayDependencyByIdx(self, idMeeting: str, idx: int) -> int:
        return self.delay_dep_by_idx.get((idMeeting, idx), 0)

    def GetDependencyRules(self) -> list[dict]:
        return list(self.dependency_rules)


class cGlobMeetingResourcesLink:
    def __init__(
        self,
        links: set[tuple[str, str]] | None = None,
        same_type_gap_quanta: int = 1,
        diff_type_gap_quanta: int = 2,
    ):
        self.links = links
        self.same_type_gap_quanta = int(same_type_gap_quanta)
        self.diff_type_gap_quanta = int(diff_type_gap_quanta)

    def IsResourceUsedOnMeeting(self, idResource: str, idMeeting: str) -> bool:
        if self.links is None:
            return True
        return (idResource, idMeeting) in self.links

    def GetSameTypeGapQuanta(self) -> int:
        return self.same_type_gap_quanta

    def GetDiffTypeGapQuanta(self) -> int:
        return self.diff_type_gap_quanta