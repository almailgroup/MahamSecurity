import 'package:security_saas/src/core/core.dart';

class DeleteAttendanceData extends PaginationListEvent {
  const DeleteAttendanceData(this.id);

  final String id;
}
