import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/holiday_response.dart';

base class HolidayListState extends PaginationListState<HolidayResponseData> {
  const HolidayListState({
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
  HolidayListState copyWith({
    bool? loading,
    List<HolidayResponseData>? data,
    bool? reachAtEnd,
    Object? error,
    int? currentIndex,

    ProgressStatus<bool>? status,
  }) {
    return HolidayListState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      currentIndex: currentIndex ?? this.currentIndex,
      status: status ?? this.status,
    );
  }
}
