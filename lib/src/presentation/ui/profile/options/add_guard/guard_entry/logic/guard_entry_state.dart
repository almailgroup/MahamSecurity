import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:geocoding/geocoding.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/guard_model.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/form_inputs/mobile.dart';

class GuardEntryState extends Equatable with FormzMixin {
  const GuardEntryState({
    this.firstName = const UserNameInput.pure(),
    this.lastName = const UserNameInput.pure(),
    this.emailAddress = const EmailAddressInput.pure(),
    this.mobile = const MobileInput.pure(),
    this.password = const PasswordInput.pure(),
    this.gender = const ExtraInput.pure(),
    this.purpose = const ExtraInput.pure(),
    this.vehicleType = const ExtraInput.pure(),
    this.vehicleNumber = const ExtraInput.pure(),
    this.dateOfBirth = const ExtraInput.pure(),
    this.height = const ExtraInput.pure(),
    this.weight = const ExtraInput.pure(),
    this.joinDate = const ExtraInput.pure(),
    this.notes = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
    this.loadingStatus = const ProgressStatus.initial(),
    this.placeMark,
    this.countryList,
    this.states = const [],
    this.cities = const [],
    this.guardDocuments = const [],
  });

  final UserNameInput firstName;
  final UserNameInput lastName;
  final EmailAddressInput emailAddress;
  final MobileInput mobile;
  final PasswordInput password;
  final ExtraInput purpose;
  final ExtraInput gender;
  final ExtraInput vehicleType;
  final ExtraInput vehicleNumber;
  final ExtraInput dateOfBirth;
  final ExtraInput height;
  final ExtraInput weight;
  final ExtraInput joinDate;
  final ExtraInput notes;
  final List<GuardDocument> guardDocuments;
  final Placemark? placeMark;
  final List<CountryModel>? countryList;
  final List<StateModel> states;
  final List<CityModel> cities;

  final ProgressStatus<GuardData> status;
  final ProgressStatus<bool> loadingStatus;

  @override
  List<Object?> get props => [
    firstName,
    lastName,
    mobile,
    emailAddress,
    purpose,
    vehicleType,
    vehicleNumber,
    status,
    loadingStatus,
    password,
    gender,
    dateOfBirth,
    height,
    weight,
    joinDate,
    notes,
    placeMark,
    states,
    countryList,
    cities,
    guardDocuments,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [
    firstName,
    lastName,
    mobile,
    purpose,
    vehicleType,
    vehicleNumber,
    emailAddress,
    password,
    gender,
    dateOfBirth,
    height,
    weight,
    joinDate,
    notes,
  ];

  GuardEntryState copyWith({
    UserNameInput? firstName,
    UserNameInput? lastName,
    EmailAddressInput? emailAddress,
    MobileInput? mobile,
    PasswordInput? password,
    ExtraInput? purpose,
    ExtraInput? gender,
    ExtraInput? vehicleType,
    ExtraInput? vehicleNumber,
    ExtraInput? dateOfBirth,
    ExtraInput? height,
    ExtraInput? weight,
    ExtraInput? joinDate,
    ExtraInput? notes,
    List<GuardDocument>? guardDocuments,
    Placemark? placeMark,
    List<CountryModel>? countryList,
    List<StateModel>? states,
    List<CityModel>? cities,
    ProgressStatus<GuardData>? status,
    ProgressStatus<bool>? loadingStatus,
  }) {
    return GuardEntryState(
      firstName: firstName ?? this.firstName,
      lastName: lastName ?? this.lastName,
      emailAddress: emailAddress ?? this.emailAddress,
      mobile: mobile ?? this.mobile,
      password: password ?? this.password,
      purpose: purpose ?? this.purpose,
      gender: gender ?? this.gender,
      vehicleType: vehicleType ?? this.vehicleType,
      vehicleNumber: vehicleNumber ?? this.vehicleNumber,
      dateOfBirth: dateOfBirth ?? this.dateOfBirth,
      height: height ?? this.height,
      weight: weight ?? this.weight,
      joinDate: joinDate ?? this.joinDate,
      notes: notes ?? this.notes,
      guardDocuments: guardDocuments ?? this.guardDocuments,
      placeMark: placeMark ?? this.placeMark,
      countryList: countryList ?? this.countryList,
      states: states ?? this.states,
      cities: cities ?? this.cities,
      status: status ?? this.status,
      loadingStatus: loadingStatus ?? this.loadingStatus,
    );
  }
}
