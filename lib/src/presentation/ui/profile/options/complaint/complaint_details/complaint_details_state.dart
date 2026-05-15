import 'package:equatable/equatable.dart';
import 'package:security_saas/src/data/services/network/response/complaint_details_response.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';

class ComplaintDetailsState extends Equatable {
  const ComplaintDetailsState({
    this.loading = true,
    this.complaint = const ComplaintResponseData(),
    this.history = const <History>[],
  });

  final bool loading;
  final ComplaintResponseData complaint;
  final List<History> history;

  ComplaintDetailsState copyWith({
    bool? loading,
    ComplaintResponseData? complaint,
    List<History>? history,
  }) {
    return ComplaintDetailsState(
      loading: loading ?? this.loading,
      complaint: complaint ?? this.complaint,
      history: history ?? this.history,
    );
  }

  @override
  List<Object?> get props => [loading, complaint, history];
}
