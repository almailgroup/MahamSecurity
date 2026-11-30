import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/services/network/response/guard_model.dart';
import 'package:security_saas/src/data/services/network/response/payroll_setting_history_response.dart';

final class PayrollGuardDetailsState extends Equatable {
  const PayrollGuardDetailsState({this.loading = false, this.history = const [], this.guardDetails, this.guardId});

  final bool loading;
  final List<PayrollSettingHistoryItem> history;
  final GuardData? guardDetails;
  final String? guardId;

  @override
  List<Object?> get props => [loading, history, guardDetails, guardId];

  PayrollGuardDetailsState copyWith({
    bool? loading,
    List<PayrollSettingHistoryItem>? history,
    GuardData? guardDetails,
    String? guardId,
  }) {
    return PayrollGuardDetailsState(
      loading: loading ?? this.loading,
      history: history ?? this.history,
      guardDetails: guardDetails ?? this.guardDetails,
      guardId: guardId ?? this.guardId,
    );
  }
}
