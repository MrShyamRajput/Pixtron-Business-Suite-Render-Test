from .projects.router import ROUTE_ENTRIES as _projects_entries
from .department_report.router import ROUTE_ENTRIES as _department_report_entries
from .status.router import ROUTE_ENTRIES as _status_entries
from .manager.router import ROUTE_ENTRIES as _manager_entries
from .documents.router import ROUTE_ENTRIES as _documents_entries
from .materials.router import ROUTE_ENTRIES as _materials_entries
from .cost_entries.router import ROUTE_ENTRIES as _cost_entries_entries
from .completion.router import ROUTE_ENTRIES as _completion_entries
from .tasks.router import ROUTE_ENTRIES as _tasks_entries
from .teams.router import ROUTE_ENTRIES as _teams_entries
from .progress.router import ROUTE_ENTRIES as _progress_entries
from .milestones.router import ROUTE_ENTRIES as _milestones_entries
from .benefits.router import ROUTE_ENTRIES as _benefits_entries
from .benefit_measurements.router import ROUTE_ENTRIES as _benefit_measurements_entries
from .roi.router import ROUTE_ENTRIES as _roi_entries


ROUTES = tuple(row for _, row in sorted(
    entry for group in (_projects_entries, _department_report_entries, _status_entries,
                        _manager_entries, _documents_entries, _materials_entries,
                        _cost_entries_entries, _completion_entries, _tasks_entries,
                        _teams_entries, _progress_entries, _milestones_entries,
                        _benefits_entries, _benefit_measurements_entries, _roi_entries)
    for entry in group
))
