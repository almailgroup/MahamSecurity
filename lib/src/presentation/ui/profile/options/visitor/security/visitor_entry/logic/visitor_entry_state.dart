import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_log_view.dart';
import 'package:security_saas/src/utils/form_inputs.dart';

class VisitorEntryState extends Equatable with FormzMixin {
  const VisitorEntryState({
    this.firstName = const UserNameInput.pure(),
    this.checkInDate = const ExtraInput.pure(),
    this.checkOutDate = const ExtraInput.pure(),
    this.mobile = const MobileInput.pure(),
    this.purpose = const ExtraInput.pure(),
    this.vehicleNumber = const ExtraInput.pure(null, 2, 10000, false, false),
    this.civilId = const ExtraInput.pure(null, 8, 20, false, false),
    this.passportNumber = const ExtraInput.pure(null, 7, 10, false, false),
    this.notes = const ExtraInput.pure(),
    this.checkInTime = const ExtraInput.pure(),
    this.checkOutTime = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
    this.args,
  });

  final UserNameInput firstName;
  final ExtraInput checkInDate;
  final ExtraInput checkInTime;
  final ExtraInput checkOutTime;
  final ExtraInput checkOutDate;
  final MobileInput mobile;
  final ExtraInput purpose;
  final ExtraInput vehicleNumber;
  final ExtraInput civilId;
  final ExtraInput passportNumber;
  final ExtraInput notes;
  final ProgressStatus<bool> status;
  final AddVisitorArgs? args;

  @override
  List<Object?> get props => [
    firstName,
    checkInDate,
    mobile,
    purpose,
    vehicleNumber,
    status,
    checkOutDate,
    notes,
    args,
    checkInTime,
    checkOutTime,
    civilId,
    passportNumber,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [
    firstName,
    mobile,
    checkInDate,
    purpose,
    notes,
    checkInTime,
    vehicleNumber,
    civilId,
    passportNumber,
  ];

  VisitorEntryState copyWith({
    UserNameInput? firstName,
    ExtraInput? checkInDate,
    ExtraInput? checkInTime,
    ExtraInput? checkOutTime,
    ExtraInput? checkOutDate,
    MobileInput? mobile,
    ExtraInput? purpose,
    ExtraInput? vehicleNumber,
    ExtraInput? civilId,
    ExtraInput? passportNumber,
    ExtraInput? notes,
    ProgressStatus<bool>? status,
    AddVisitorArgs? args,
  }) {
    return VisitorEntryState(
      firstName: firstName ?? this.firstName,
      checkInDate: checkInDate ?? this.checkInDate,
      checkInTime: checkInTime ?? this.checkInTime,
      checkOutTime: checkOutTime ?? this.checkOutTime,
      checkOutDate: checkOutDate ?? this.checkOutDate,
      mobile: mobile ?? this.mobile,
      purpose: purpose ?? this.purpose,
      vehicleNumber: vehicleNumber ?? this.vehicleNumber,
      civilId: civilId ?? this.civilId,
      passportNumber: passportNumber ?? this.passportNumber,
      notes: notes ?? this.notes,
      status: status ?? this.status,
      args: args ?? this.args,
    );
  }
}
