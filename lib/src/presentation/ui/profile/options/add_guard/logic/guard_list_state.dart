import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/selfie_reminder_setting_model.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';

base class GuardListState extends PaginationListState<GuardResponseData> {
  const GuardListState({
    super.data,
    super.error,
    super.loading,
    super.reachAtEnd,
    this.currentIndex = 0,
    this.status = const ProgressStatus.initial(),
    this.selfieReminderSettings,
  });

  final int currentIndex;
  final ProgressStatus<bool> status;
  final SelfieReminderSettingModel? selfieReminderSettings;

  @override
  List<Object?> get props => super.props..add([currentIndex, status, selfieReminderSettings]);

  @override
  GuardListState copyWith({
    bool? loading,
    List<GuardResponseData>? data,
    bool? reachAtEnd,
    Object? error,
    int? currentIndex,
    ProgressStatus<bool>? status,
    SelfieReminderSettingModel? selfieReminderSettings,
  }) {
    return GuardListState(
      loading: loading ?? this.loading,
      data: data ?? this.data,
      reachAtEnd: reachAtEnd ?? this.reachAtEnd,
      error: error ?? this.error,
      currentIndex: currentIndex ?? this.currentIndex,
      status: status ?? this.status,
      selfieReminderSettings: selfieReminderSettings ?? this.selfieReminderSettings,
    );
  }
}
