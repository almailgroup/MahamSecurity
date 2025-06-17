import 'package:common_extensions/common_extensions.dart';
import 'package:country_picker/country_picker.dart';
import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/role_permission_repository.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/data/services/network/response/supervisor_response_data.dart';
import 'package:security_saas/src/presentation/ui/profile/options/role_permission/supervisor_list/add_supervisor/logic/add_supervisor_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs.dart';


base class AddSupervisorCubit extends BaseCubit<AddSupervisorState> {
  AddSupervisorCubit({
    this.args,
    required LoadingHandler loadingHandler,
    required RolePermissionRepository rolePermissionRepository,
  }) : _loadingHandler = loadingHandler,
       _rolePermissionRepository = rolePermissionRepository,
       super(AddSupervisorState(args: args));

  final SupervisorResponseData? args;
  final RolePermissionRepository _rolePermissionRepository;

  final LoadingHandler _loadingHandler;

  Future<List<RoleListResponse>> fetchRoleData(int page) async {
    return await _rolePermissionRepository.getRoleList(page: page);
  }

  Future<void> getRoleList() async {
    try {
      final result = await processRequest(_rolePermissionRepository.getRoleList);
      if (result != null) {
        final activeRoles = result.where((e) => e.status == ActiveStatus.active.value).toList();
        emit(state.copyWith(roleList: activeRoles));
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  void onFullNameChanged(String value) {
    emit(state.copyWith(fullName: UserNameInput.dirty(value)));
  }

  void onRoleChanged(String value) {
    emit(state.copyWith(role: ExtraInput.dirty(value)));
  }

  void onEmailChanged(String value) {
    emit(state.copyWith(emailAddress: EmailAddressInput.dirty(value)));
  }

  void onPasswordChanged(String value) {
    emit(state.copyWith(password: PasswordInput.dirty(value)));
  }

  void onMobileChanged(String value, PhoneDetail phoneDetail) {
    emit(state.copyWith(mobile: MobileInput.dirty(value, phoneDetail)));
  }

  void setData({
    required String fullName,
    required String emailAddress,
    required String mobile,
    required String role,
    required PhoneDetail? phoneDetail,
  }) {
    emit(
      state.copyWith(
        fullName: UserNameInput.pure(fullName),
        emailAddress: EmailAddressInput.pure(emailAddress),
        mobile: MobileInput.pure(mobile, phoneDetail),
        password: const PasswordInput.pure('Test@123'),
        role: ExtraInput.pure(role),
      ),
    );
  }

  bool isGuardDataEdited() {
    final original = state.args;

    final nameChanged = original?.name != state.fullName.value;
    final emailChanged = original?.email != state.emailAddress.value;
    final currentMobile = '+${state.mobile.phoneDetail?.code} ${state.mobile.value}';
    final mobileChanged = original?.mobile != currentMobile;
    final originalRole = original?.roleId?.roleName?.toLowerCase();
    final currentRole = state.role.value.toLowerCase();
    final roleChanged = originalRole != currentRole;

    /*    final passwordChanged = state.password.value.isNotEmpty;
    Log.debug('Password changed (not empty): ${state.password.value.isNotEmpty}');*/

    final isEdited = nameChanged || emailChanged || mobileChanged || roleChanged /*|| passwordChanged*/;

    return isEdited;
  }

  Future<void> submitEntry() async {
    if (state.isNotValid) return;
    final role = state.roleList.where((e) => e.roleName == state.role.value).map((e) => e.id).firstOrNull;

    emit(state.copyWith(loadingStatus: const ProgressStatus.processing()));

    try {
      final result = await processRequest(() {
        return _rolePermissionRepository.addSupervisor(
          name: state.fullName.value,
          email: state.emailAddress.value,
          mobile: '+${state.mobile.phoneDetail?.code} ${state.mobile.value}',
          password: state.password.value,
          roleId: role ?? '',
        );
      }, loadingHandler: _loadingHandler.handleLoading);
      if (result ?? false) {
        emit(state.copyWith(loadingStatus: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(loadingStatus: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> onUpdateGuard() async {
    if (state.isNotValid) return;

    emit(state.copyWith(loadingStatus: const ProgressStatus.processing()));

    if (isGuardDataEdited()) {
      final role = state.roleList.where((e) => e.roleName == state.role.value).map((e) => e.id).firstOrNull;

      try {
        final result = await processRequest(
          () => _rolePermissionRepository.updateSupervisor(
            supervisorId: args?.id ?? '',
            name: state.fullName.value,
            email: state.emailAddress.value,
            mobile: '+${state.mobile.phoneDetail?.code} ${state.mobile.value}',
            roleId: role ?? '',
          ),
          loadingHandler: _loadingHandler.handleLoading,
        );
        if (result ?? false) {
          emit(state.copyWith(loadingStatus: const ProgressStatus.success(true)));
        }
      } catch (error, stackTrace) {
        emit(state.copyWith(loadingStatus: ProgressStatus.failed(error)));
        handleError(error, stackTrace);
      }
    } else {
      emit(state.copyWith(loadingStatus: const ProgressStatus.success(true)));
    }
  }
}
