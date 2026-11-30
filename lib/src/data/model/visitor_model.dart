import 'package:json_annotation/json_annotation.dart';
import 'package:security_saas/src/core/base/base_entity.dart';
import 'package:security_saas/src/data/services/network/request/guard.dart';

part 'visitor_model.g.dart';

/// Returns [url] if it looks like a real S3 path, otherwise null.
/// The list API returns bare MongoDB ObjectIds (24 hex chars) as placeholders
/// before the file is uploaded; those are not valid S3 keys.
String? _validFileUrl(String? url) {
  if (url == null || url.isEmpty) return null;
  // A 24-character lowercase hex string is just an ObjectId reference, not a real path
  if (RegExp(r'^[0-9a-f]{24}$').hasMatch(url)) return null;
  return url;
}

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
class VisitorVehicle {
  const VisitorVehicle({this.id, this.vehicleNo, this.vehicleImage});

  @JsonKey(name: '_id')
  final String? id;
  final String? vehicleNo;
  final dynamic vehicleImage;

  // Helper: only accept real S3 keys (contain '/'), not raw ObjectIds
  bool isValidS3Path(String? path) =>
      path != null && path.isNotEmpty && path.contains('/');

  String? get vehicleImageUrl {
    if (vehicleImage == null) return null;
    if (vehicleImage is String) {
      final String? vPath = vehicleImage as String?;
      return isValidS3Path(vPath) ? vPath : null;
    }
    if (vehicleImage is Map) {
      final String? vPath = vehicleImage['fileUrl'] as String?;
      return isValidS3Path(vPath) ? vPath : null;
    }
    return null;
  }

  /// Stable unique ID for this vehicle entry.
  /// Falls back to the vehicleImage ObjectId when the vehicle itself
  /// is not returned with an _id by the list API.
  String? get vehicleId {
    if (id != null && id!.isNotEmpty) return id;
    if (vehicleImage == null) return null;
    if (vehicleImage is String) return vehicleImage as String;
    if (vehicleImage is Map) {
      return vehicleImage['_id'] as String?;
    }
    return null;
  }

  factory VisitorVehicle.fromJson(Map<String, dynamic> json) => _$VisitorVehicleFromJson(json);

  Map<String, dynamic> toJson() => _$VisitorVehicleToJson(this);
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
    this.reason,
    this.notes,
    this.civilId,
    this.passportNumber,
    this.email,
    this.documentImage,
    this.vehicles,
    this.visitorPassId,
    this.passportImages,
    this.civilIdImages,
  });

  factory VisitorData.fromJson(Map<String, dynamic> json) {
    final Map<String, dynamic> modifiedJson = Map<String, dynamic>.from(json);

    // Parse passportImages from passportImagesData or passportImages
    final passportDataJson = json['passportImagesData'] ?? json['passportImages'];
    List<Map<String, dynamic>> cleanPassportImages = [];
    if (passportDataJson is List) {
      for (final e in passportDataJson) {
        if (e is Map<String, dynamic>) {
          if (e['fileUrl'] != null) {
            cleanPassportImages.add({
              'fileUrl': e['fileUrl'],
              'fileType': e['fileType'] ?? 'image/jpeg',
              'fileSize': e['fileSize'] ?? 0,
              'name': e['name'],
              'thumbnail': e['thumbnail'],
            });
          } else if (e['fileId'] is Map<String, dynamic>) {
            final fileIdMap = e['fileId'] as Map<String, dynamic>;
            cleanPassportImages.add({
              'fileUrl': fileIdMap['fileUrl'],
              'fileType': fileIdMap['fileType'] ?? 'image/jpeg',
              'fileSize': fileIdMap['fileSize'] ?? 0,
              'name': fileIdMap['name'] ?? e['name'],
              'thumbnail': fileIdMap['thumbnail'] ?? e['thumbnail'],
            });
          }
        }
      }
    }
    modifiedJson['passportImages'] = cleanPassportImages;

    // Parse civilIdImages from civilIdImagesData or civilIdImages
    final civilIdDataJson = json['civilIdImagesData'] ?? json['civilIdImages'];
    List<Map<String, dynamic>> cleanCivilIdImages = [];
    if (civilIdDataJson is List) {
      for (final e in civilIdDataJson) {
        if (e is Map<String, dynamic>) {
          if (e['fileUrl'] != null) {
            cleanCivilIdImages.add({
              'fileUrl': e['fileUrl'],
              'fileType': e['fileType'] ?? 'image/jpeg',
              'fileSize': e['fileSize'] ?? 0,
              'name': e['name'],
              'thumbnail': e['thumbnail'],
            });
          } else if (e['fileId'] is Map<String, dynamic>) {
            final fileIdMap = e['fileId'] as Map<String, dynamic>;
            cleanCivilIdImages.add({
              'fileUrl': fileIdMap['fileUrl'],
              'fileType': fileIdMap['fileType'] ?? 'image/jpeg',
              'fileSize': fileIdMap['fileSize'] ?? 0,
              'name': fileIdMap['name'] ?? e['name'],
              'thumbnail': fileIdMap['thumbnail'] ?? e['thumbnail'],
            });
          }
        }
      }
    }
    modifiedJson['civilIdImages'] = cleanCivilIdImages;

    return _$VisitorDataFromJson(modifiedJson);
  }

  final Guard? guard;
  final Guard? site;
  final String? name;
  final String? mobile;
  final DateTime? checkIn;
  final DateTime? checkOut;
  final String? vehicleNo;
  final int? purpose;
  final String? reason;
  final String? notes;
  final String? civilId;
  final String? passportNumber;
  final String? email;
  final dynamic documentImage;
  final List<VisitorVehicle>? vehicles;
  final String? visitorPassId;
  final List<VisitorFileData>? passportImages;
  final List<VisitorFileData>? civilIdImages;

  List<String> get documentImageUrls {
    final List<String> urls = [];

    // Fallback to old documentImage field
    if (documentImage != null) {
      if (documentImage is String) {
        final url = _validFileUrl(documentImage as String);
        if (url != null) urls.add(url);
      } else if (documentImage is Map) {
        final url = _validFileUrl(documentImage['fileUrl'] as String?);
        if (url != null) urls.add(url);
      } else if (documentImage is List) {
        final listUrls = (documentImage as List)
            .map((dynamic e) {
              if (e is String) return _validFileUrl(e);
              if (e is Map) return _validFileUrl(e['fileUrl'] as String?);
              return null;
            })
            .whereType<String>();
        urls.addAll(listUrls);
      }
    }

    // Add new civilIdImages and passportImages
    if (civilIdImages != null) {
      for (final img in civilIdImages!) {
        final url = _validFileUrl(img.fileUrl);
        if (url != null && !urls.contains(url)) {
          urls.add(url);
        }
      }
    }
    if (passportImages != null) {
      for (final img in passportImages!) {
        final url = _validFileUrl(img.fileUrl);
        if (url != null && !urls.contains(url)) {
          urls.add(url);
        }
      }
    }

    return urls;
  }

  String? get documentImageUrl {
    final urls = documentImageUrls;
    return urls.isNotEmpty ? urls.first : null;
  }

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
    reason,
    notes,
    civilId,
    passportNumber,
    email,
    documentImage,
    vehicles,
    visitorPassId,
    passportImages,
    civilIdImages,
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
    String? reason,
    String? notes,
    String? civilId,
    String? passportNumber,
    String? email,
    String? documentImage,
    List<VisitorVehicle>? vehicles,
    String? visitorPassId,
    List<VisitorFileData>? passportImages,
    List<VisitorFileData>? civilIdImages,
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
      reason: reason ?? this.reason,
      notes: notes ?? this.notes,
      civilId: civilId ?? this.civilId,
      passportNumber: passportNumber ?? this.passportNumber,
      email: email ?? this.email,
      documentImage: documentImage ?? this.documentImage,
      vehicles: vehicles ?? this.vehicles,
      visitorPassId: visitorPassId ?? this.visitorPassId,
      passportImages: passportImages ?? this.passportImages,
      civilIdImages: civilIdImages ?? this.civilIdImages,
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

  factory Guard.fromJson(Map<String, dynamic> json) {
    final Map<String, dynamic> modifiedJson = Map<String, dynamic>.from(json);
    if (json.containsKey('_id')) {
      modifiedJson['id'] = json['_id'];
    }
    return _$GuardFromJson(modifiedJson);
  }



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
