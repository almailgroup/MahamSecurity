import 'package:equatable/equatable.dart';
import 'package:formz/formz.dart';
import 'package:geocoding/geocoding.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/city_list_model.dart';
import 'package:security_saas/src/data/model/country_list_model.dart';
import 'package:security_saas/src/data/model/guard_model.dart';
import 'package:security_saas/src/data/model/guard_response_data.dart';
import 'package:security_saas/src/data/model/state_list_model.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/form_inputs/mobile.dart';

class GuardEntryState extends Equatable with FormzMixin {
  const GuardEntryState({
    this.args,
    this.fullName = const UserNameInput.pure(),
    this.emailAddress = const EmailAddressInput.pure(),
    this.mobile = const MobileInput.pure(),
    this.password = const PasswordInput.pure(),
    this.gender = const ExtraInput.pure(),
    this.dateOfBirth = const ExtraInput.pure(),
    this.height = const ExtraInput.pure(),
    this.weight = const ExtraInput.pure(),
    this.joinDate = const ExtraInput.pure(),
    // this.location = const ExtraInput.pure(),
    this.guardType = const ExtraInput.pure(),
    this.notes = const ExtraInput.pure(),
    this.status = const ProgressStatus.initial(),
    this.loadingStatus = const ProgressStatus.initial(),
    this.placeMark,
    this.countryList,
    this.states = const [],
    this.cities = const [],
    this.guardDocuments = const [],
    this.filePathList = const [],
    this.guardTypeList = const [],
  });

  final GuardResponseData? args;
  final UserNameInput fullName;
  final EmailAddressInput emailAddress;
  final MobileInput mobile;
  final PasswordInput password;
  final ExtraInput gender;
  final ExtraInput dateOfBirth;
  final ExtraInput height;
  final ExtraInput weight;
  final ExtraInput joinDate;
  final ExtraInput notes;

  // final ExtraInput location;
  final ExtraInput guardType;
  final List<GuardDocument> guardDocuments;
  final Placemark? placeMark;
  final List<CountryModel>? countryList;
  final List<StateModel> states;
  final List<CityModel> cities;
  final List<dynamic> filePathList;
  final List<GuardType> guardTypeList;

  final ProgressStatus<GuardData> status;
  final ProgressStatus<bool> loadingStatus;

  @override
  List<Object?> get props => [
    args,
    fullName,
    mobile,
    emailAddress,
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
    filePathList,
    // location,
    guardTypeList,
    guardDocuments,
    guardType,
  ];

  @override
  List<FormzInput<Object, Object?>> get inputs => [
    fullName,
    mobile,
    emailAddress,
    password,
    gender,
    guardType,
    dateOfBirth,
    height,
    weight,
    joinDate,
    notes,
    // location,
  ];

  GuardEntryState copyWith({
    GuardResponseData? args,
    UserNameInput? fullName,
    EmailAddressInput? emailAddress,
    MobileInput? mobile,
    PasswordInput? password,
    ExtraInput? gender,
    ExtraInput? dateOfBirth,
    ExtraInput? height,
    ExtraInput? weight,
    ExtraInput? joinDate,
    ExtraInput? notes,
    ExtraInput? guardType,
    List<GuardDocument>? guardDocuments,
    Placemark? placeMark,
    List<CountryModel>? countryList,
    List<StateModel>? states,
    List<CityModel>? cities,
    List<dynamic>? filePathList,
    List<GuardType>? guardTypeList,
    ProgressStatus<GuardData>? status,
    ProgressStatus<bool>? loadingStatus,
  }) {
    return GuardEntryState(
      args: args ?? this.args,
      fullName: fullName ?? this.fullName,
      emailAddress: emailAddress ?? this.emailAddress,
      mobile: mobile ?? this.mobile,
      password: password ?? this.password,
      gender: gender ?? this.gender,
      dateOfBirth: dateOfBirth ?? this.dateOfBirth,
      height: height ?? this.height,
      weight: weight ?? this.weight,
      joinDate: joinDate ?? this.joinDate,
      notes: notes ?? this.notes,
      guardType: guardType ?? this.guardType,
      guardDocuments: guardDocuments ?? this.guardDocuments,
      placeMark: placeMark ?? this.placeMark,
      countryList: countryList ?? this.countryList,
      states: states ?? this.states,
      cities: cities ?? this.cities,
      filePathList: filePathList ?? this.filePathList,
      guardTypeList: guardTypeList ?? this.guardTypeList,
      status: status ?? this.status,
      loadingStatus: loadingStatus ?? this.loadingStatus,
    );
  }
}
