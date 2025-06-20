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
    this.vehicleNumber = const ExtraInput.pure(),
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
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [
    firstName,
    mobile,
    checkInDate,
    purpose,
    vehicleNumber,
    notes,
    checkInTime,
    // checkOutDate,
    // checkOutTime,
  ];

  VisitorEntryState copyWith({
    UserNameInput? firstName,
    ExtraInput? checkInDate,
    ExtraInput? checkOutDate,
    MobileInput? mobile,
    ExtraInput? purpose,
    ExtraInput? vehicleNumber,
    ExtraInput? notes,
    ExtraInput? checkInTime,
    ExtraInput? checkOutTime,
    ProgressStatus<bool>? status,
    AddVisitorArgs? args,
  }) {
    return VisitorEntryState(
      firstName: firstName ?? this.firstName,
      checkInDate: checkInDate ?? this.checkInDate,
      checkOutDate: checkOutDate ?? this.checkOutDate,
      mobile: mobile ?? this.mobile,
      purpose: purpose ?? this.purpose,
      vehicleNumber: vehicleNumber ?? this.vehicleNumber,
      notes: notes ?? this.notes,
      status: status ?? this.status,
      args: args ?? this.args,
      checkInTime: checkInTime ?? this.checkInTime,
      checkOutTime: checkOutTime ?? this.checkOutTime,
    );
  }
}
