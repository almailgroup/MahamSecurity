import 'package:security_saas/src/core/logic/pagination_list.dart';

class DeleteSiteList extends PaginationListEvent {
  const DeleteSiteList(this.id);

  final String id;
}

class ActiveDeActiveSiteList extends PaginationListEvent {
  const ActiveDeActiveSiteList(this.id, this.index);

  final String id;
  final int index;
}
