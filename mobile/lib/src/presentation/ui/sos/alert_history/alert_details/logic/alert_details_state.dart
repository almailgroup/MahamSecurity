import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/services/network/response/sos_history_response.dart';

class AlertDetailsState extends Equatable {
  const AlertDetailsState({
    this.alert,
    this.isInitializing = false,
    this.successMessage,
    this.errorMessage,
  });

  final SosHistoryResponse? alert;
  /// True while fetching SOS detail from `/sos/details/:id`; full document is loaded before showing content.
  final bool isInitializing;
  final String? successMessage;
  final String? errorMessage;

  AlertDetailsState copyWith({
    SosHistoryResponse? alert,
    bool? isInitializing,
    String? successMessage,
    String? errorMessage,
  }) {
    return AlertDetailsState(
      alert: alert ?? this.alert,
      isInitializing: isInitializing ?? this.isInitializing,
      successMessage: successMessage ?? this.successMessage,
      errorMessage: errorMessage ?? this.errorMessage,
    );
  }

  @override
  List<Object?> get props => [alert, isInitializing, successMessage, errorMessage];
}
