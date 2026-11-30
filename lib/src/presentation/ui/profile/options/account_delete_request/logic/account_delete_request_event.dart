import 'package:security_saas/src/core/logic/pagination_list/pagination_list_event.dart';

/// Search account delete requests.
class SearchAccountDeleteRequests extends PaginationListEvent {
  const SearchAccountDeleteRequests(this.query);
  final String query;
}
