import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/ui/profile/logic/profile_event.dart';
import 'package:security_saas/src/presentation/ui/profile/logic/profile_state.dart';
import 'package:security_saas/src/utils/enum.dart';

base class ProfileBloc extends BaseBloc<ProfileEvent, ProfileState> {
  ProfileBloc({
    required AuthRepository authRepository,
    required LoadingHandler loadingHandler,
    required UserRepository userRepository,
  }) : _authRepository = authRepository,
       _loadingHandler = loadingHandler,
       userData = userRepository.getCurrentUser(),
       super(const ProfileState()) {
    on<SetProfileList>(profileListTile);
    on<UserLogoutRequested>(_onUserLogoutRequested, transformer: droppable());
    on<DeActiveAccount>(_onDeActiveAccount, transformer: droppable());
  }

  final AuthRepository _authRepository;
  final LoadingHandler _loadingHandler;

  final UserData? userData;

  void profileListTile(SetProfileList event, Emitter<ProfileState> emit) {
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    List<DrawerOptionEnum> getDrawerOptions(UserType? userType) {
      switch (userType) {
        case UserType.guard:
          return [
            DrawerOptionEnum.attendance,
            DrawerOptionEnum.leave,
            DrawerOptionEnum.visitor,
            DrawerOptionEnum.sos,
            // DrawerOptionEnum.instruction,
            DrawerOptionEnum.payslips,
            DrawerOptionEnum.mark,
            // DrawerOptionEnum.shift
            DrawerOptionEnum.deActiveAccount,
            DrawerOptionEnum.logOut,
          ];
        case UserType.company || UserType.supervisor:
          return [
            DrawerOptionEnum.site,
            DrawerOptionEnum.complaint,
            DrawerOptionEnum.guardType,
            DrawerOptionEnum.guard,
            DrawerOptionEnum.payroll,
            DrawerOptionEnum.attendance,
            DrawerOptionEnum.shifting,
            DrawerOptionEnum.assignGuard,
            DrawerOptionEnum.visitor,
            DrawerOptionEnum.leave,
            DrawerOptionEnum.task,
            DrawerOptionEnum.rolePermission,
            DrawerOptionEnum.deActiveAccount,
            DrawerOptionEnum.logOut,
          ];
        default:
          return [];
      }
    }
    emit(state.copyWith(drawerOptionsList: getDrawerOptions(userType)));
  }

  Future<void> _onUserLogoutRequested(UserLogoutRequested event, Emitter<ProfileState> emit) async {
    try {
      emit(state.copyWith(logoutStatus: const ProgressStatus.processing()));
      await processRequest(_authRepository.userLogout, loadingHandler: _loadingHandler.handleLoading);
      emit(state.copyWith(logoutStatus: const ProgressStatus.success(true)));
    } catch (error, stackTrace) {
      emit(state.copyWith(logoutStatus: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> _onDeActiveAccount(DeActiveAccount event, Emitter<ProfileState> emit) async {
    try {
      emit(state.copyWith(deActiveAccountStatus: const ProgressStatus.processing()));
      await processRequest(_authRepository.deActiveAccount, loadingHandler: _loadingHandler.handleLoading);
      emit(state.copyWith(deActiveAccountStatus: const ProgressStatus.success(true)));
    } catch (error, stackTrace) {
      emit(state.copyWith(deActiveAccountStatus: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}
