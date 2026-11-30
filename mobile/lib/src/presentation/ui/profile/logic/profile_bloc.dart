import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/ui/profile/logic/profile_event.dart';
import 'package:security_saas/src/presentation/ui/profile/logic/profile_state.dart';

base class ProfileBloc extends BaseBloc<ProfileEvent, ProfileState> {
  ProfileBloc({
    required AuthRepository authRepository,
    required LoadingHandler loadingHandler,
    required UserRepository userRepository,
    required LocalStorageService localStorageService,
    required SocketClientService socketClientService,
  }) : _authRepository = authRepository,
       _loadingHandler = loadingHandler,
       super(const ProfileState()) {
    on<UserLogoutRequested>(_onUserLogoutRequested, transformer: droppable());
    on<DeActiveAccount>(_onDeActiveAccount, transformer: droppable());
  }

  final AuthRepository _authRepository;
  final LoadingHandler _loadingHandler;

  Future<void> _onUserLogoutRequested(UserLogoutRequested event, Emitter<ProfileState> emit) async {
    try {
      emit(state.copyWith(logoutStatus: const ProgressStatus.processing()));
      await processRequest(
        _authRepository.userLogout,
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );

      emit(state.copyWith(logoutStatus: const ProgressStatus.success(true)));
    } catch (error, stackTrace) {
      emit(state.copyWith(logoutStatus: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> _onDeActiveAccount(DeActiveAccount _, Emitter<ProfileState> emit) async {
    try {
      emit(state.copyWith(deActiveAccountStatus: const ProgressStatus.processing()));
      await processRequest(
        _authRepository.requestAccountDelete,
        loadingHandler: _loadingHandler.handleLoading,
        throwOnError: true,
      );
      emit(state.copyWith(deActiveAccountStatus: const ProgressStatus.success(true)));
    } catch (error, stackTrace) {
      emit(state.copyWith(deActiveAccountStatus: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}
