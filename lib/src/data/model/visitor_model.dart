import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';

part 'visitor_model.g.dart';

@JsonSerializable()
class VisitorModel {
  final List<VisitorData>? data;

  factory VisitorModel.fromJson(Map<String, dynamic> json) => _$VisitorModelFromJson(json);

  VisitorModel({this.data});

  List<Object?> get props => [data];

  Map<String, dynamic> toJson() => _$VisitorModelToJson(this);

  VisitorModel copyWith({List<VisitorData>? data}) => VisitorModel(data: data ?? this.data);
}

@JsonSerializable()
final class VisitorData extends BaseEntity {
  const VisitorData({
    required super.id,
    this.guard,
    this.site,
    this.name,
    this.mobile,
    this.checkIn,
    this.checkOut,
    this.vehicleNo,
    this.purpose,
    this.notes,
    this.civilId,
    this.passportNumber,
  });

  factory VisitorData.fromJson(Map<String, dynamic> json) => _$VisitorDataFromJson(json);

  final Guard? guard;
  final Guard? site;
  final String? name;
  final String? mobile;
  final DateTime? checkIn;
  final DateTime? checkOut;
  final String? vehicleNo;
  final int? purpose;
  final String? notes;
  final String? civilId;
  final String? passportNumber;

  @override
  List<Object?> get props => [
    id,
    name,
    mobile,
    guard,
    site,
    checkIn,
    checkOut,
    vehicleNo,
    purpose,
    notes,
    civilId,
    passportNumber,
  ];

  Map<String, dynamic> toJson() => _$VisitorDataToJson(this);

  VisitorData copyWith({
    String? id,
    Guard? guard,
    Guard? site,
    String? name,
    String? mobile,
    DateTime? checkIn,
    DateTime? checkOut,
    String? vehicleNo,
    int? purpose,
    String? notes,
    String? civilId,
    String? passportNumber,
  }) {
    return VisitorData(
      id: id ?? this.id,
      guard: guard ?? this.guard,
      site: site ?? this.site,
      name: name ?? this.name,
      mobile: mobile ?? this.mobile,
      checkIn: checkIn ?? this.checkIn,
      checkOut: checkOut ?? this.checkOut,
      vehicleNo: vehicleNo ?? this.vehicleNo,
      purpose: purpose ?? this.purpose,
      notes: notes ?? this.notes,
      civilId: civilId ?? this.civilId,
      passportNumber: passportNumber ?? this.passportNumber,
    );
  }
}

@JsonSerializable()
class Guard {
  final String? id;
  final String? name;
  final String? email;
  final String? mobile;
  final String? profileImage;

  factory Guard.fromJson(Map<String, dynamic> json) => _$GuardFromJson(json);

  Guard({this.id, this.name, this.email, this.mobile, this.profileImage});

  List<Object?> get props => [id, name, email, mobile, profileImage];

  Map<String, dynamic> toJson() => _$GuardToJson(this);

  Guard copyWith({String? id, String? name, String? email, String? mobile, String? profileImage}) {
    return Guard(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      mobile: mobile ?? this.mobile,
      profileImage: profileImage ?? this.profileImage,
    );
  }
}
