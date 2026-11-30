import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/dashboard_summary_model.dart';
import 'package:security_saas/src/data/repository/dashboard_repository.dart';
import 'package:security_saas/src/data/repository/user_repository.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/event/event_dispatcher.dart';
import 'package:security_saas/src/utils/event/events.dart';
import 'package:security_saas/src/utils/log.dart';
import 'package:security_saas/src/utils/subscription_mixin.dart';

import 'dashboard_summary_event.dart';
import 'dashboard_summary_state.dart';

class DashboardSummaryBloc extends Bloc<DashboardSummaryEvent, DashboardSummaryState> with StreamSubscriptionMixin {
  DashboardSummaryBloc({
    required DashboardRepository dashboardRepository,
    required UserRepository userRepository,
  })  : _dashboardRepository = dashboardRepository,
        _userRepository = userRepository,
        super(const DashboardSummaryState()) {
    on<FetchDashboardSummary>(_onFetchDashboardSummary);

    addSubscription(
      EventDispatcher.instance.on<RefreshDashboardSummaryEvent>().listen((_) {
        add(const FetchDashboardSummary());
      }),
    );
  }

  final DashboardRepository _dashboardRepository;
  final UserRepository _userRepository;

  @override
  Future<void> close() {
    cancelAllSubscriptions();
    return super.close();
  }

  Future<void> _onFetchDashboardSummary(
    FetchDashboardSummary event,
    Emitter<DashboardSummaryState> emit,
  ) async {
    try {
      final currentUser = _userRepository.getCurrentUser();
      final userType = currentUser?.userType;

      // Guard / Employee (userType == 5) does not manage requests/approvals.
      // Skip dashboard summary API call for Guard user type.
      if (userType == UserType.guard.value) {
        emit(state.copyWith(status: const ProgressStatus.success(true), summary: const DashboardSummaryModel()));
        return;
      }

      emit(state.copyWith(status: const ProgressStatus.processing()));
      final summary = await _dashboardRepository.getTodayAttendanceSummary();
      emit(state.copyWith(status: const ProgressStatus.success(true), summary: summary));
    } catch (e, st) {
      Log.error('Error fetching dashboard summary: $e\n$st');
      emit(state.copyWith(status: ProgressStatus.failed(e.toString())));
    }
  }
}
