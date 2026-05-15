import 'package:common_extensions/common_extensions.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/complaint_details/complaint_details_state.dart';
import 'package:security_saas/src/utils/enum.dart';

base class ComplaintDetailsCubit extends BaseCubit<ComplaintDetailsState> {
  ComplaintDetailsCubit({required TaskRepository taskRepository, required ComplaintResponseData args})
    : _taskRepository = taskRepository,
      data = args,
      super(ComplaintDetailsState(complaint: args)) {
    fetchComplaintDetails();
  }

  final TaskRepository _taskRepository;
  final ComplaintResponseData data;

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
        emit(
          state.copyWith(
            loading: false,
            complaint: ComplaintResponseData(
              id: result.id ?? data.id,
              subject: result.subject ?? data.subject,
              description: result.description ?? data.description,
              status: result.status != null
                  ? ComplaintStatus.values.firstWhereOrNull((e) => e.value == result.status)
                  : data.status,
              reply: result.reply?.toString() ?? data.reply,
              user: result.user ?? data.user,
              documents: result.documents ?? data.documents,
              replyDocuments: result.replyDocuments ?? data.replyDocuments,
            ),
            history: result.history,
          ),
        );
      } else {
        emit(state.copyWith(loading: false));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(loading: false));
      handleError(error, stackTrace);
    }
  }
}
