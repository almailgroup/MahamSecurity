import 'package:security_saas/src/core/core.dart';

class DeleteNoteData extends PaginationListEvent {
  const DeleteNoteData(this.id);

  final String id;
}
