import 'package:security_saas/src/core/core.dart';

class DeleteInstructionList extends PaginationListEvent {
  const DeleteInstructionList(this.id);

  final String id;
}
