import 'package:security_saas/src/core/logic/pagination_list.dart';

class CancelLeave extends PaginationListEvent {
  const CancelLeave(this.id);

  final String id;
}
