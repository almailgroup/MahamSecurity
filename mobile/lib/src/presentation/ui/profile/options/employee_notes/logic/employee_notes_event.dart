import 'package:security_saas/src/core/logic/pagination_list/pagination_list_event.dart';

abstract class EmployeeNotesEvent extends PaginationListEvent {
  const EmployeeNotesEvent();
}

class SearchEmployeeNotes extends EmployeeNotesEvent {
  final String query;
  const SearchEmployeeNotes(this.query);
}

class FilterByGuard extends EmployeeNotesEvent {
  final String? guardId;
  const FilterByGuard(this.guardId);
}

class FilterBySite extends EmployeeNotesEvent {
  final String? siteId;
  const FilterBySite(this.siteId);
}

class ChangeTab extends EmployeeNotesEvent {
  final int tabIndex;
  const ChangeTab(this.tabIndex);
}

class GetGuardsList extends EmployeeNotesEvent {
  const GetGuardsList();
}

class GetSitesList extends EmployeeNotesEvent {
  const GetSitesList();
}

class AddNote extends EmployeeNotesEvent {
  final String title;
  final String description;
  final String date;
  final List<dynamic>? documents;
  const AddNote({required this.title, required this.description, required this.date, this.documents});
}

class UpdateNote extends EmployeeNotesEvent {
  final String noteId;
  final String title;
  final String description;
  final String date;
  final List<dynamic>? documents;
  const UpdateNote({required this.noteId, required this.title, required this.description, required this.date, this.documents});
}

class DeleteNote extends EmployeeNotesEvent {
  final String noteId;
  const DeleteNote(this.noteId);
}

class UpdatePermissionStatus extends EmployeeNotesEvent {
  final bool hasPermission;
  const UpdatePermissionStatus(this.hasPermission);
}
