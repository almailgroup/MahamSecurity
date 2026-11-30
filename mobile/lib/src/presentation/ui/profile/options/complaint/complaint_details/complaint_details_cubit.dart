import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/complaint_details/complaint_details_state.dart';

base class ComplaintDetailsCubit extends BaseCubit<ComplaintDetailsState> with HydratedMixin {
  ComplaintDetailsCubit({required TaskRepository taskRepository, required ComplaintResponseData args})
    : _taskRepository = taskRepository,
      data = args,
      super(ComplaintDetailsState(complaint: args)) {
    hydrate();
    fetchComplaintDetails();
  }

  final TaskRepository _taskRepository;
  final ComplaintResponseData data;

  @override
  String get id => data.id ?? '';

  Future<void> fetchComplaintDetails() async {
    final complainId = data.id;
    if (complainId == null || complainId.isEmpty) {
      emit(state.copyWith(loading: false));
      return;
    }

    emit(state.copyWith(loading: true));
    try {
      final result = await processRequest(() => _taskRepository.getComplaintDetails(complainId: complainId));
      if (result != null) {
        emit(state.copyWith(loading: false, complaint: result, history: result.history ?? []));
      } else {
        emit(state.copyWith(loading: false));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(loading: false));
      handleError(error, stackTrace);
    }
  }

  @override
  ComplaintDetailsState? fromJson(Map<String, dynamic> json) {
    try {
      final complaintJson = json['complaint'] as Map<String, dynamic>?;
      final historyJson = json['history'] as List?;
      return ComplaintDetailsState(
        loading: false,
        complaint: complaintJson != null
            ? ComplaintResponseData.fromJson(complaintJson)
            : data,
        history: historyJson
            ?.map((e) => History.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList() ??
            const <History>[],
      );
    } catch (_) {
      return null;
    }
  }

  @override
  Map<String, dynamic>? toJson(ComplaintDetailsState state) {
    return {
      'complaint': state.complaint.toJson(),
      'history': state.history.map((e) => e.toJson()).toList(),
    };
  }
}
