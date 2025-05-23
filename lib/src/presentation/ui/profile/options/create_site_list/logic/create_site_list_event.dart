sealed class CreateSiteListEvent {}

class FetchSiteList extends CreateSiteListEvent {
  FetchSiteList();
}

class LoadMoreSiteList extends CreateSiteListEvent {
  LoadMoreSiteList();
}

class RefreshSiteList extends CreateSiteListEvent {
  RefreshSiteList();
}

class DeleteSiteList extends CreateSiteListEvent {
  DeleteSiteList();
}
