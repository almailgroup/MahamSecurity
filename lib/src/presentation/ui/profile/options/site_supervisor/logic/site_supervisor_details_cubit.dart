import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';

class SiteSupervisorDetailsState extends Equatable {
  const SiteSupervisorDetailsState({this.status = const ProgressStatus.initial(), this.details});

  final ProgressStatus<SiteSupervisorDetails> status;
  final SiteSupervisorDetails? details;

  SiteSupervisorDetailsState copyWith({
    ProgressStatus<SiteSupervisorDetails>? status,
    SiteSupervisorDetails? details,
  }) {
    return SiteSupervisorDetailsState(status: status ?? this.status, details: details ?? this.details);
  }

  @override
  List<Object?> get props => [status, details];
}

base class SiteSupervisorDetailsCubit extends BaseCubit<SiteSupervisorDetailsState> {
  SiteSupervisorDetailsCubit({required SiteSupervisorGateway gateway, required this.siteSupervisorId})
    : _gateway = gateway,
      super(const SiteSupervisorDetailsState());

  final SiteSupervisorGateway _gateway;
  final String siteSupervisorId;

  Future<void> load() async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final details = await _gateway.fetchDetails(siteSupervisorId);
      emit(state.copyWith(status: ProgressStatus.success(details), details: details));
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}
