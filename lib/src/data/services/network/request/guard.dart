import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/utils/constants.dart';

part 'guard.g.dart';

@JsonSerializable(includeIfNull: false)
class VisitorRequest extends Equatable {
  const VisitorRequest({
    this.site,
    this.visitorId,
    this.name,
    required this.mobile,
    this.checkIn,
    this.checkOut,
    required this.vehicleNo,
    required this.purpose,
    this.notes,
    this.civilId,
    this.passportNumber,
  });

  final String? site;
  final String? visitorId;
  final String? name;
  final String? mobile;
  final String? checkIn;
  final String? checkOut;
  final String? vehicleNo;
  final int? purpose;
  final String? notes;
  final String? civilId;
  final String? passportNumber;

  @override
  List<Object?> get props => [
    site,
    name,
    mobile,
    checkIn,
    checkOut,
    vehicleNo,
    purpose,
    notes,
    visitorId,
    civilId,
    passportNumber,
  ];

  factory VisitorRequest.fromJson(Map<String, dynamic> json) => _$VisitorRequestFromJson(json);

  Map<String, dynamic> toJson() => _$VisitorRequestToJson(this);
}

@JsonSerializable()
class DeleteVisitorRequest extends Equatable {
  const DeleteVisitorRequest({required this.visitorId});

  factory DeleteVisitorRequest.fromJson(Map<String, dynamic> json) => _$DeleteVisitorRequestFromJson(json);

  final String visitorId;

  @override
  List<Object?> get props => [visitorId];

  Map<String, dynamic> toJson() => _$DeleteVisitorRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
class GuardCheckInRequest extends Equatable {
  factory GuardCheckInRequest.fromJson(Map<String, dynamic> json) => _$GuardCheckInRequestFromJson(json);

  final String? schedulingId;
  final String? attendanceId;
  final String deviceInfo;
  final String address;
  final String? city;
  final String? state;
  final String country;
  final String street;
  final String zipcode;

  // final String countryId;
  // final String? stateId;
  // final String? cityId;
  final List<double> coordinates;
  final String qrKey;

  @override
  List<Object?> get props => [
    schedulingId,
    attendanceId,
    deviceInfo,
    address,
    city,
    state,
    country,
    street,
    zipcode,
    // countryId,
    // stateId,
    // cityId,
    coordinates,
    qrKey,
  ];

  Map<String, dynamic> toJson() {
    final json = _$GuardCheckInRequestToJson(this);
    json.removeWhere((key, value) {
      if (value == null) return true;
      if (value is String && value.trim().isEmpty) return true;
      if (value is Iterable && value.isEmpty) return true;
      return false;
    });
    return json;
  }

  const GuardCheckInRequest({
    this.schedulingId,
    this.attendanceId,
    required this.deviceInfo,
    required this.address,
    this.city,
    this.state,
    required this.country,
    required this.street,
    required this.zipcode,
    // required this.countryId,
    // this.stateId,
    // this.cityId,
    required this.coordinates,
    required this.qrKey,
  });
}

@JsonSerializable(includeIfNull: false)
class GuardAttendanceRequest extends Equatable {
  const GuardAttendanceRequest({this.fromDate, this.toDate, this.attendanceId});

  factory GuardAttendanceRequest.fromJson(Map<String, dynamic> json) => _$GuardAttendanceRequestFromJson(json);

  final String? fromDate;
  final String? toDate;
  final String? attendanceId;

  @override
  List<Object?> get props => [fromDate, toDate, attendanceId];

  Map<String, dynamic> toJson() => _$GuardAttendanceRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
class GuardShiftRequest extends Equatable {
  const GuardShiftRequest({required this.page, this.limit = AppConstants.pageSize, this.toDate, this.fromDate});

  factory GuardShiftRequest.fromJson(Map<String, dynamic> json) => _$GuardShiftRequestFromJson(json);

  final int page;
  final int limit;
  final String? toDate;
  final String? fromDate;

  @override
  List<Object?> get props => [page, limit, toDate, fromDate];

  Map<String, dynamic> toJson() => _$GuardShiftRequestToJson(this);
}
