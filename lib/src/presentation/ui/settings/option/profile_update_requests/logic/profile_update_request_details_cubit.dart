import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/data/repository/profile_update_request_repository.dart';
import 'package:security_saas/src/presentation/ui/settings/option/profile_update_requests/logic/profile_update_request_details_state.dart';

base class ProfileUpdateRequestDetailsCubit extends BaseCubit<ProfileUpdateRequestDetailsState> {
  ProfileUpdateRequestDetailsCubit({
    required ProfileUpdateRequestRepository repository,
    required String requestId,
  })  : _repository = repository,
        _requestId = requestId,
        super(const ProfileUpdateRequestDetailsState()) {
    fetchRequestById();
  }

  final ProfileUpdateRequestRepository _repository;
  final String _requestId;

  Future<void> fetchRequestById() async {
    if (_requestId.isEmpty) {
      emit(state.copyWith(loading: false));
      return;
    }
    
    emit(state.copyWith(loading: true));
    try {
      final result = await processRequest(
        () => _repository.getRequestById(requestId: _requestId),
      );
      if (result != null) {
        emit(state.copyWith(loading: false, item: result));
      } else {
        emit(state.copyWith(loading: false));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(loading: false));
      handleError(error, stackTrace);
    }
  }
}
