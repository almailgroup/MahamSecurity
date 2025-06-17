import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/data/services/network/response/supervisor_response_data.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

class AddSupervisorState extends Equatable with FormzMixin {
  final SupervisorResponseData? args;
  final UserNameInput fullName;
  final EmailAddressInput emailAddress;
  final MobileInput mobile;
  final PasswordInput password;
  final ExtraInput role;
  final List<RoleListResponse> roleList;
  final ProgressStatus<GuardData> status;
  final ProgressStatus<bool> loadingStatus;

  const AddSupervisorState({
    this.args,
    this.fullName = const UserNameInput.pure(),
    this.emailAddress = const EmailAddressInput.pure(),
    this.mobile = const MobileInput.pure(),
    this.password = const PasswordInput.pure(),
    this.role = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
    this.loadingStatus = const ProgressStatus.initial(),
    this.roleList = const [],
  });

  @override
  List<Object?> get props => [args, fullName, mobile, emailAddress, status, loadingStatus, password, role, roleList];

  @override
  List<FormzInput<Object, Object?>> get inputs => [fullName, mobile, emailAddress, password, role];

  AddSupervisorState copyWith({
    SupervisorResponseData? args,
    UserNameInput? fullName,
    EmailAddressInput? emailAddress,
    MobileInput? mobile,
    PasswordInput? password,
    ExtraInput? role,
    List<RoleListResponse>? roleList,
    ProgressStatus<GuardData>? status,
    ProgressStatus<bool>? loadingStatus,
  }) {
    return AddSupervisorState(
      args: args ?? this.args,
      fullName: fullName ?? this.fullName,
      emailAddress: emailAddress ?? this.emailAddress,
      mobile: mobile ?? this.mobile,
      password: password ?? this.password,
      role: role ?? this.role,
      roleList: roleList ?? this.roleList,
      status: status ?? this.status,
      loadingStatus: loadingStatus ?? this.loadingStatus,
    );
  }
}
