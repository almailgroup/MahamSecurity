import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/response/document_response_model.dart';

part 'guard_model.g.dart';

@JsonSerializable(includeIfNull: false)
final class GuardData {
  const GuardData({
    this.name,
    this.user,
    this.email,
    this.mobile,
    this.password,
    this.gender,
    this.dateOfBirth,
    this.profileImage,
    this.height,
    this.weight,
    this.language,
    this.guardType,
    this.joinDate,
    this.street,
    this.city,
    this.state,
    this.country,
    this.zipcode,
    this.address,
    this.countryId,
    this.stateId,
    this.cityId,
    this.coordinates,
    this.notes,
    this.guardDocuments,
    this.guardDocument,
    this.removeDocument,
    this.guardId,
    this.id,
    this.isDeleted,
    this.weekoffDates,
    this.employeeId,
  });

  factory GuardData.fromJson(Map<String, dynamic> json) => _$GuardDataFromJson(json);
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? email;
  final String? user;
  final String? mobile;
  final String? password;
  final String? gender;
  final String? dateOfBirth;
  final String? height;
  final String? weight;
  final String? language;
  final String? guardType;
  final String? joinDate;
  final String? profileImage;
  final String? street;
  final String? city;
  final String? state;
  final String? country;
  final String? zipcode;
  final String? address;
  final String? countryId;
  final String? stateId;
  final String? cityId;
  final String? guardId;
  final String? employeeId;
  final List<double>? coordinates;
  final String? notes;
  final List<DocumentResponseModel>? guardDocuments;
  final List<UploadFileResponse>? guardDocument;
  final List<dynamic>? removeDocument;
  final int? isDeleted;
  final List<WeekOffDate>? weekoffDates;

  List<Object?> get props => [
    id,
    name,
    email,
    mobile,
    password,
    gender,
    user,
    dateOfBirth,
    height,
    weight,
    language,
    profileImage,
    guardType,
    joinDate,
    street,
    city,
    state,
    country,
    zipcode,
    address,
    countryId,
    stateId,
    cityId,
    coordinates,
    notes,
    guardDocuments,
    guardDocument,
    removeDocument,
    isDeleted,
    weekoffDates,
    employeeId,
  ];

  Map<String, dynamic> toJson() => _$GuardDataToJson(this);
}


@JsonSerializable()
class WeekOffDate extends Equatable {
  final int? year;
  @JsonKey(name: 'weekoffDates')
  final List<String>? weekOffDates;

  const WeekOffDate({this.year, this.weekOffDates});

  @override
  List<Object?> get props => [];

  factory WeekOffDate.fromJson(Map<String, dynamic> json) => _$WeekOffDateFromJson(json);

  Map<String, dynamic> toJson() => _$WeekOffDateToJson(this);
}