import 'dart:ui';

import 'package:security_saas/src/core/core.dart';

class DeleteRoleData extends PaginationListEvent {
  const DeleteRoleData(this.id,this.callback);

  final String id;
  final VoidCallback callback;

}

class UpdateRoleStatus extends PaginationListEvent {
  const UpdateRoleStatus(this.id);

  final String id;
}
