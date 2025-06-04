import 'package:security_saas/src/core/logic/pagination_list.dart';

class GetCompanyLeaveData extends PaginationListEvent {
  const GetCompanyLeaveData();
}

class ApproveLeave extends PaginationListEvent {
  const ApproveLeave(this.id);

  final String id;
}

class RejectLeave extends PaginationListEvent {
  const RejectLeave(this.id,this.reason);

  final String id;
  final String reason;
}