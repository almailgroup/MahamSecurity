import 'package:equatable/equatable.dart';
import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/utils/constants.dart';

part 'guard.g.dart';

@JsonSerializable(includeIfNull: false)
class VisitorFileData extends Equatable {
  const VisitorFileData({
    required this.fileUrl,
    required this.fileType,
    required this.fileSize,
    this.name,
    this.thumbnail,
  });

  final String fileUrl;
  final String fileType;
  final int fileSize;
  final String? name;
  final String? thumbnail;

  @override
  List<Object?> get props => [fileUrl, fileType, fileSize, name, thumbnail];

  factory VisitorFileData.fromJson(Map<String, dynamic> json) => _$VisitorFileDataFromJson(json);

  Map<String, dynamic> toJson() => _$VisitorFileDataToJson(this);
}

@JsonSerializable(includeIfNull: false)
class VehicleEntry extends Equatable {
  const VehicleEntry({required this.vehicleNo, this.vehicleImage, this.id});

  @JsonKey(name: '_id')
  final String? id;
  final String vehicleNo;
  final VisitorFileData? vehicleImage;

  @override
  List<Object?> get props => [id, vehicleNo, vehicleImage];

  factory VehicleEntry.fromJson(Map<String, dynamic> json) => _$VehicleEntryFromJson(json);

  Map<String, dynamic> toJson() => _$VehicleEntryToJson(this);
}

@JsonSerializable(includeIfNull: false)
class VisitorRequest extends Equatable {
  const VisitorRequest({
    this.site,
    this.visitorId,
    this.name,
    this.mobile,
    this.email,
    this.checkIn,
    this.checkOut,
    this.vehicleNo,
    this.purpose,
    this.reason,
    this.notes,
    this.civilId,
    this.passportNumber,
    this.hasVehicle,
    this.vehicles,
    this.documentImage,
    this.removeVehicles,
    this.passportImages,
    this.civilIdImages,
  });

  final String? site;
  final String? visitorId;
  final String? name;
  final String? mobile;
  final String? email;
  final String? checkIn;
  final String? checkOut;
  final String? vehicleNo;
  final int? purpose;
  final String? reason;
  final String? notes;
  final String? civilId;
  final String? passportNumber;
  final bool? hasVehicle;
  final List<VehicleEntry>? vehicles;
  final List<VisitorFileData>? documentImage;
  final List<String>? removeVehicles;
  final List<VisitorFileData>? passportImages;
  final List<VisitorFileData>? civilIdImages;

  @override
  List<Object?> get props => [
    site,
    name,
    mobile,
    email,
    checkIn,
    checkOut,
    vehicleNo,
    purpose,
    reason,
    notes,
    visitorId,
    civilId,
    passportNumber,
    hasVehicle,
    vehicles,
    documentImage,
    removeVehicles,
    passportImages,
    civilIdImages,
  ];

  factory VisitorRequest.fromJson(Map<String, dynamic> json) => _$VisitorRequestFromJson(json);

  Map<String, dynamic> toJson() => _$VisitorRequestToJson(this);
}

@JsonSerializable(includeIfNull: false)
class VisitorScanRequest extends Equatable {
  const VisitorScanRequest({required this.visitorId, required this.location});

  factory VisitorScanRequest.fromJson(Map<String, dynamic> json) => _$VisitorScanRequestFromJson(json);

  final String visitorId;
  final String location;

  @override
  List<Object?> get props => [visitorId, location];

  Map<String, dynamic> toJson() => _$VisitorScanRequestToJson(this);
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
  final String? checkInImage;
  final String? checkOutImage;
  final double? latitude;
  final double? longitude;

  // final String countryId;
  // final String? stateId;
  // final String? cityId;
  final List<double> coordinates;
  final String? qrKey;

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
    checkInImage,
    checkOutImage,
    latitude,
    longitude,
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
    this.checkInImage,
    this.checkOutImage,
    this.latitude,
    this.longitude,
    // required this.countryId,
    // this.stateId,
    // this.cityId,
    required this.coordinates,
    this.qrKey,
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
