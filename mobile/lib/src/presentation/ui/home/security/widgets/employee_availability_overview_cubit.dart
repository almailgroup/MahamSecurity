import 'package:equatable/equatable.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/services/network/response/employee_availability_response.dart';
import 'package:security_saas/src/utils/enum.dart';

class EmployeeAvailabilityOverviewState extends Equatable {
  const EmployeeAvailabilityOverviewState({
    this.status = const ProgressStatusInitial(),
    this.freeGuards = const [],
    this.freeingGuards = const [],
    this.assigneeUserType = 5,
  });

  final ProgressStatus<dynamic> status;
  final List<EmployeeAvailabilityResponse> freeGuards;
  final List<EmployeeAvailabilityResponse> freeingGuards;
  final int assigneeUserType;

  EmployeeAvailabilityOverviewState copyWith({
    ProgressStatus<dynamic>? status,
    List<EmployeeAvailabilityResponse>? freeGuards,
    List<EmployeeAvailabilityResponse>? freeingGuards,
    int? assigneeUserType,
  }) {
    return EmployeeAvailabilityOverviewState(
      status: status ?? this.status,
      freeGuards: freeGuards ?? this.freeGuards,
      freeingGuards: freeingGuards ?? this.freeingGuards,
      assigneeUserType: assigneeUserType ?? this.assigneeUserType,
    );
  }

  @override
  List<Object?> get props => [status, freeGuards, freeingGuards, assigneeUserType];
}

class EmployeeAvailabilityOverviewCubit extends HydratedCubit<EmployeeAvailabilityOverviewState> {
  EmployeeAvailabilityOverviewCubit({required CompanyRepository companyRepository})
    : _companyRepository = companyRepository,
      super(const EmployeeAvailabilityOverviewState());

  final CompanyRepository _companyRepository;
  int _requestId = 0;

  Future<void> fetchOverview({int? assigneeUserType}) async {
    final type = assigneeUserType ?? state.assigneeUserType;
    if (state.status is ProgressStatusProcessing && type == state.assigneeUserType) return;

    final requestId = ++_requestId;
    final switchingWorkforce = type != state.assigneeUserType;
    try {
      emit(
        state.copyWith(
          status: const ProgressStatusProcessing(),
          assigneeUserType: type,
          freeGuards: switchingWorkforce ? const [] : state.freeGuards,
          freeingGuards: switchingWorkforce ? const [] : state.freeingGuards,
        ),
      );

      final results = await Future.wait([
        _companyRepository.getEmployeeAvailability(limit: 5, daysLeft: 'free', assigneeUserType: type),
        _companyRepository.getEmployeeAvailability(limit: 5, daysLeft: '7', assigneeUserType: type),
      ]);
      if (requestId != _requestId) return;

      emit(
        state.copyWith(
          status: const ProgressStatusSuccess(null),
          assigneeUserType: type,
          freeGuards: results[0],
          freeingGuards: results[1],
        ),
      );
    } catch (e) {
      if (requestId != _requestId) return;
      emit(state.copyWith(status: ProgressStatusFailed<Object>(e), assigneeUserType: type));
    }
  }

  @override
  EmployeeAvailabilityOverviewState? fromJson(Map<String, dynamic> json) {
    try {
      final freeGuardsJson = json['freeGuards'] as List?;
      final freeingGuardsJson = json['freeingGuards'] as List?;
      return EmployeeAvailabilityOverviewState(
        freeGuards:
            freeGuardsJson
                ?.map((e) => EmployeeAvailabilityResponse.fromJson(Map<String, dynamic>.from(e as Map)))
                .toList() ??
            const [],
        freeingGuards:
            freeingGuardsJson
                ?.map((e) => EmployeeAvailabilityResponse.fromJson(Map<String, dynamic>.from(e as Map)))
                .toList() ??
            const [],
        assigneeUserType: json['assigneeUserType'] as int? ?? UserType.guard.value,
        status: const ProgressStatusInitial(),
      );
    } catch (_) {
      return null;
    }
  }

  @override
  Map<String, dynamic>? toJson(EmployeeAvailabilityOverviewState state) {
    return {
      'freeGuards': state.freeGuards.map((e) => e.toJson()).toList(),
      'freeingGuards': state.freeingGuards.map((e) => e.toJson()).toList(),
      'assigneeUserType': state.assigneeUserType,
    };
  }
}
