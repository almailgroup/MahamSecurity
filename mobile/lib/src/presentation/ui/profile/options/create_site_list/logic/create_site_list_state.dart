import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';

base class CreateSiteListState extends PaginationListState<SiteData> {
  const CreateSiteListState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.currentIndex = 0,
    this.status = const ProgressStatus.initial(),
  });

  final int currentIndex;
  final ProgressStatus<bool> status;

  @override
  List<Object?> get props => super.props..add([currentIndex, status]);

  @override
  CreateSiteListState copyWith({
    bool? loading,
    List<SiteData>? data,
    bool? reachAtEnd,
    Object? error,
    int? currentIndex,
    ProgressStatus<bool>? status,
  }) {
    return CreateSiteListState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      currentIndex: currentIndex ?? this.currentIndex,
      status: status ?? this.status,
    );
  }
}
