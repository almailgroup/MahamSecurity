import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/form_inputs/mobile.dart';

class VisitorEntryState extends Equatable with FormzMixin {
  const VisitorEntryState({
    this.firstName = const UserNameInput.pure(),
    this.lastName = const UserNameInput.pure(),
    this.mobile = const MobileInput.pure(),
    this.purpose = const ExtraInput.pure(),
    this.vehicleType = const ExtraInput.pure(),
    this.vehicleNumber = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
  });

  final UserNameInput firstName;
  final UserNameInput lastName;
  final MobileInput mobile;
  final ExtraInput purpose;
  final ExtraInput vehicleType;
  final ExtraInput vehicleNumber;
  final ProgressStatus<VisitorData> status;

  @override
  List<Object?> get props => [firstName, lastName, mobile, purpose, vehicleType, vehicleNumber, status];

  @override
  List<FormzInput<Object, Object?>> get inputs => [firstName, lastName, mobile,  purpose,vehicleType, vehicleNumber,];

  VisitorEntryState copyWith({
    UserNameInput? firstName,
    UserNameInput? lastName,
    MobileInput? mobile,
    ExtraInput? purpose,
    ExtraInput? vehicleType,
    ExtraInput? vehicleNumber,
    ProgressStatus<VisitorData>? status,
  }) {
    return VisitorEntryState(
      firstName: firstName ?? this.firstName,
      lastName: lastName ?? this.lastName,
      mobile: mobile ?? this.mobile,
      purpose: purpose ?? this.purpose,
      vehicleType: vehicleType ?? this.vehicleType,
      vehicleNumber: vehicleNumber ?? this.vehicleNumber,
      status: status ?? this.status,
    );
  }
}
