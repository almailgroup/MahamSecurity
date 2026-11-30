import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/news_response_data.dart';

base class AnnouncementListState extends PaginationListState<NewsData> {
  const AnnouncementListState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.targetTypeFilter,
    this.statusFilter,
  });

  final int? targetTypeFilter;
  final int? statusFilter;

  @override
  AnnouncementListState copyWith({
    bool? loading,
    List<NewsData>? data,
    bool? reachAtEnd,
    Object? error,
    int? targetTypeFilter,
    int? statusFilter,
  }) {
    return AnnouncementListState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      targetTypeFilter: targetTypeFilter ?? this.targetTypeFilter,
      statusFilter: statusFilter ?? this.statusFilter,
    );
  }

  @override
  List<Object?> get props => [data, loading, reachAtEnd, error, targetTypeFilter, statusFilter];
}
