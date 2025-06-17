import 'dart:ui';

import 'package:security_saas/src/core/core.dart';

class DeleteInstructionList extends PaginationListEvent {
  const DeleteInstructionList(this.id,  this.callback);

  final String id;
  final VoidCallback callback;

}
