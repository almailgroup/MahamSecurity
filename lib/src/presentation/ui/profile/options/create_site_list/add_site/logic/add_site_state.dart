import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/form_inputs/mobile.dart';

final class AddSiteState extends Equatable with FormzMixin {
  final AddSiteArgs? args;
  final UserNameInput name;
  final EmailAddressInput email;
  final MobileInput mobile;
  final PasswordInput password;
  final ExtraInput address;
  final ProgressStatus<bool> status;

  @override
  List<Object?> get props => [args, name, email, mobile, password, address, status];

  @override
  List<FormzInput<Object, Object?>> get inputs => [name, email, mobile, password, address];

  const AddSiteState({
    this.args,
    this.name = const UserNameInput.pure(),
    this.email = const EmailAddressInput.pure(),
    this.mobile = const MobileInput.pure(),
    this.password = const PasswordInput.pure(),
    this.address = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
  });

  AddSiteState copyWith({
    AddSiteArgs? args,
    UserNameInput? name,
    EmailAddressInput? email,
    MobileInput? mobile,
    PasswordInput? password,
    ExtraInput? address,
    ProgressStatus<bool>? status
  }) {
    return AddSiteState(
      args: args ?? this.args,
      name: name ?? this.name,
      email: email ?? this.email,
      mobile: mobile ?? this.mobile,
      password: password ?? this.password,
      address: address ?? this.address,
    );
  }
}
