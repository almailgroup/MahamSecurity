import 'package:equatable/equatable.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/data/model/peer_verification_model.dart';
import 'package:security_saas/src/data/repository/peer_verification_repository.dart';

class AssignedPeerVerificationState extends Equatable {
  const AssignedPeerVerificationState({this.loading = true, this.items = const [], this.error});

  final bool loading;
  final List<PeerVerificationModel> items;
  final Object? error;

  AssignedPeerVerificationState copyWith({bool? loading, List<PeerVerificationModel>? items, Object? error}) {
    return AssignedPeerVerificationState(
      loading: loading ?? this.loading,
      items: items ?? this.items,
      error: error,
    );
  }

  @override
  List<Object?> get props => [loading, items, error];
}

base class AssignedPeerVerificationCubit extends BaseCubit<AssignedPeerVerificationState> {
  AssignedPeerVerificationCubit({required PeerVerificationRepository repository})
    : _repository = repository,
      super(const AssignedPeerVerificationState()) {
    load();
  }

  final PeerVerificationRepository _repository;

  Future<void> load() async {
    emit(state.copyWith(loading: true, error: null));
    final result = await processRequest(
      _repository.getAssigned,
      errorHandler: (error, stackTrace) {
        if (!isClosed) emit(state.copyWith(loading: false, error: error, items: const []));
      },
    );
    if (result != null && !isClosed) {
      emit(AssignedPeerVerificationState(loading: false, items: result));
    }
  }
}
