import 'package:security_saas/src/core/logic/pagination_list.dart';

import '../../../../../../data/services/network/request/request.dart';

class SearchSendEmailList extends PaginationListEvent {
  const SearchSendEmailList(this.query);

  final String query;
}

class DebouncedSearchSendEmailList extends PaginationListEvent {
  const DebouncedSearchSendEmailList();
}

class ChangeSendEmailFilter extends PaginationListEvent {
  const ChangeSendEmailFilter({
    this.targetType,
    this.fromDate,
    this.toDate,
    this.clearTargetType = false,
    this.clearFromDate = false,
    this.clearToDate = false,
  });

  final SendTargetType? targetType;
  final DateTime? fromDate;
  final DateTime? toDate;
  final bool clearTargetType;
  final bool clearFromDate;
  final bool clearToDate;
}
