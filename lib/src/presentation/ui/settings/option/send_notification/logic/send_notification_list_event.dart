import 'package:flutter/foundation.dart';
import 'package:security_saas/src/core/logic/pagination_list.dart';

class SearchSendNotificationList extends PaginationListEvent {
  const SearchSendNotificationList(this.query);

  final String query;
}

class DebouncedSearchSendNotificationList extends PaginationListEvent {
  const DebouncedSearchSendNotificationList();
}

class ResendSendNotificationEvent extends PaginationListEvent {
  const ResendSendNotificationEvent(this.notificationId, {this.onSuccess});

  final String notificationId;
  final VoidCallback? onSuccess;
}
