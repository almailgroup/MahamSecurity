import 'package:common_extensions/common_extensions.dart';
import 'package:equatable/equatable.dart';

String? siteSupervisorIdOf(dynamic value) {
  if (value == null) return null;
  if (value is String) {
    final trimmed = value.trim();
    return trimmed.isEmpty ? null : trimmed;
  }
  if (value is Map) {
    return siteSupervisorIdOf(value['_id'] ?? value[r'$oid']);
  }
  final text = value.toString().trim();
  return text.isEmpty ? null : text;
}

String siteSupervisorYmd(dynamic value) {
  if (value == null) return '';
  final raw = value.toString().trim();
  if (raw.isEmpty) return '';
  final dateOnly = RegExp(r'^(\d{4}-\d{2}-\d{2})').firstMatch(raw);
  if (dateOnly != null) return dateOnly.group(1)!;
  final parsed = DateTime.tryParse(raw);
  if (parsed == null) return '';
  final local = parsed.toLocal();
  final month = local.month.toString().padLeft(2, '0');
  final day = local.day.toString().padLeft(2, '0');
  return '${local.year}-$month-$day';
}

/// Calendar day for date of birth, matching guard details (`DateFormat` on the parsed instant).
/// A bare `yyyy-MM-dd` value is already the selected day and is left unchanged.
String formatSiteSupervisorGuardDate(dynamic value) {
  if (value == null) return '';
  final raw = value.toString().trim();
  if (raw.isEmpty) return '';
  if (RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(raw)) return raw;
  final parsed = DateTime.tryParse(raw);
  if (parsed == null) return '';
  return parsed.dateFormat('yyyy-MM-dd');
}

/// Calendar day of a stored instant in the company attendance timezone.
/// A bare `yyyy-MM-dd` value is already a calendar date and is left unchanged.
String formatSiteSupervisorCompanyDate(dynamic value, [String timezone = '']) {
  if (value == null) return '';
  final raw = value.toString().trim();
  if (raw.isEmpty) return '';
  if (RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(raw)) return raw;
  final parsed = DateTime.tryParse(raw);
  if (parsed == null) return '';
  final zoned = parsed.toUtc().toCompanyTimeZone(timezone);
  final month = zoned.month.toString().padLeft(2, '0');
  final day = zoned.day.toString().padLeft(2, '0');
  return '${zoned.year}-$month-$day';
}

class SiteSupervisorSiteRef extends Equatable {
  const SiteSupervisorSiteRef({required this.id, this.name, this.isActive});

  factory SiteSupervisorSiteRef.fromJson(Map<String, dynamic> json) {
    return SiteSupervisorSiteRef(
      id: siteSupervisorIdOf(json['_id']) ?? '',
      name: json['name'] as String?,
      isActive: json['isActive'] is num ? (json['isActive'] as num).toInt() : null,
    );
  }

  final String id;
  final String? name;
  final int? isActive;

  @override
  List<Object?> get props => [id, name, isActive];
}

class SiteSupervisorDocument extends Equatable {
  const SiteSupervisorDocument({this.id, this.name, this.fileUrl, this.fileType});

  factory SiteSupervisorDocument.fromJson(Map<String, dynamic> json) {
    return SiteSupervisorDocument(
      id: siteSupervisorIdOf(json['_id']),
      name: json['name'] as String?,
      fileUrl: json['fileUrl'] as String? ?? json['path'] as String?,
      fileType: json['fileType'] as String? ?? json['type'] as String?,
    );
  }

  final String? id;
  final String? name;
  final String? fileUrl;
  final String? fileType;

  @override
  List<Object?> get props => [id, name, fileUrl, fileType];
}

class SiteSupervisorListItem extends Equatable {
  const SiteSupervisorListItem({
    required this.id,
    this.name,
    this.email,
    this.mobile,
    this.profileImage,
    this.supervisorNumber,
    this.isActive,
    this.sites = const [],
  });

  factory SiteSupervisorListItem.fromJson(Map<String, dynamic> json) {
    final sites = json['sites'];
    return SiteSupervisorListItem(
      id: siteSupervisorIdOf(json['_id']) ?? '',
      name: json['name'] as String?,
      email: json['email'] as String?,
      mobile: json['mobile'] as String?,
      profileImage: json['profileImage'] as String?,
      supervisorNumber: json['supervisorNumber'] as String?,
      isActive: json['isActive'] is num ? (json['isActive'] as num).toInt() : null,
      sites: sites is List
          ? sites.whereType<Map>().map((item) => SiteSupervisorSiteRef.fromJson(Map<String, dynamic>.from(item))).toList()
          : const [],
    );
  }

  final String id;
  final String? name;
  final String? email;
  final String? mobile;
  final String? profileImage;
  final String? supervisorNumber;
  final int? isActive;
  final List<SiteSupervisorSiteRef> sites;

  String get siteNames {
    final names = sites.map((site) => site.name?.trim() ?? '').where((name) => name.isNotEmpty);
    return names.join(', ');
  }

  SiteSupervisorListItem copyWith({int? isActive}) {
    return SiteSupervisorListItem(
      id: id,
      name: name,
      email: email,
      mobile: mobile,
      profileImage: profileImage,
      supervisorNumber: supervisorNumber,
      isActive: isActive ?? this.isActive,
      sites: sites,
    );
  }

  @override
  List<Object?> get props => [id, name, email, mobile, profileImage, supervisorNumber, isActive, sites];
}

class SiteSupervisorDetails extends Equatable {
  const SiteSupervisorDetails({
    required this.id,
    this.name,
    this.email,
    this.mobile,
    this.profileImage,
    this.isActive,
    this.createdAt,
    this.address,
    this.countryId,
    this.stateId,
    this.cityId,
    this.permanentCountry,
    this.permanentState,
    this.permanentCity,
    this.presentCountry,
    this.presentState,
    this.presentCity,
    this.nationalityDisplay,
    this.supervisorNumber,
    this.gender,
    this.dateOfBirth,
    this.height,
    this.weight,
    this.joinDate,
    this.notes,
    this.nationality,
    this.civilId,
    this.civilIdExpiryDate,
    this.passportNumber,
    this.passportExpiryDate,
    this.drivingLicence,
    this.drivingLicenceExpiryDate,
    this.presentAddress,
    this.presentAddressCountryId,
    this.presentAddressStateId,
    this.presentAddressCityId,
    this.isPresentSameAsPermanent = false,
    this.qualification,
    this.experience,
    this.leavePolicyId,
    this.leavePolicyName,
    this.weekOffDays = const [],
    this.siteIds = const [],
    this.sites = const [],
    this.documents = const [],
  });

  factory SiteSupervisorDetails.fromJson(Map<String, dynamic> json) {
    final supervisor = json['supervisor'] is Map ? Map<String, dynamic>.from(json['supervisor'] as Map) : const <String, dynamic>{};
    final address = json['address'] is Map ? Map<String, dynamic>.from(json['address'] as Map) : const <String, dynamic>{};
    final presentAddress = supervisor['presentAddress'] is Map
        ? Map<String, dynamic>.from(supervisor['presentAddress'] as Map)
        : const <String, dynamic>{};
    final permanentLocation = json['permanentAddressLocation'] is Map
        ? Map<String, dynamic>.from(json['permanentAddressLocation'] as Map)
        : const <String, dynamic>{};
    final presentLocation = json['presentAddressLocation'] is Map
        ? Map<String, dynamic>.from(json['presentAddressLocation'] as Map)
        : const <String, dynamic>{};
    final leavePolicy = json['leavePolicy'] is Map ? Map<String, dynamic>.from(json['leavePolicy'] as Map) : null;
    final sites = json['sites'];
    final documents = json['documents'];
    final weekOff = supervisor['weekOffDays'];
    final siteIds = supervisor['siteManagementIds'] ?? supervisor['siteIds'];

    return SiteSupervisorDetails(
      id: siteSupervisorIdOf(json['_id']) ?? '',
      name: json['name'] as String?,
      email: json['email'] as String?,
      mobile: json['mobile'] as String?,
      profileImage: json['profileImage'] as String?,
      isActive: json['isActive'] is num ? (json['isActive'] as num).toInt() : null,
      createdAt: json['createdAt']?.toString(),
      address: address['fullAddress'] as String?,
      countryId: siteSupervisorIdOf(json['countryId']),
      stateId: siteSupervisorIdOf(json['stateId']),
      cityId: siteSupervisorIdOf(json['cityId']),
      permanentCountry: permanentLocation['country'] as String? ?? address['country'] as String?,
      permanentState: permanentLocation['state'] as String? ?? address['state'] as String?,
      permanentCity: permanentLocation['city'] as String? ?? address['city'] as String?,
      presentCountry: presentLocation['country'] as String? ?? presentAddress['country'] as String?,
      presentState: presentLocation['state'] as String? ?? presentAddress['state'] as String?,
      presentCity: presentLocation['city'] as String? ?? presentAddress['city'] as String?,
      nationalityDisplay: json['nationalityDisplay'] as String?,
      supervisorNumber: supervisor['supervisorNumber'] as String?,
      gender: supervisor['gender'] as String?,
      dateOfBirth: supervisor['dateOfBirth']?.toString(),
      height: supervisor['height']?.toString(),
      weight: supervisor['weight']?.toString(),
      joinDate: supervisor['joinDate']?.toString(),
      notes: supervisor['notes'] as String?,
      nationality: siteSupervisorIdOf(supervisor['nationality']),
      civilId: supervisor['civilId'] as String?,
      civilIdExpiryDate: siteSupervisorYmd(supervisor['civilIdExpiryDate']),
      passportNumber: supervisor['passportNumber'] as String?,
      passportExpiryDate: siteSupervisorYmd(supervisor['passportExpiryDate']),
      drivingLicence: supervisor['drivingLicence'] as String?,
      drivingLicenceExpiryDate: siteSupervisorYmd(supervisor['drivingLicenceExpiryDate']),
      presentAddress: presentAddress['fullAddress'] as String?,
      presentAddressCountryId: siteSupervisorIdOf(supervisor['presentAddressCountryId']),
      presentAddressStateId: siteSupervisorIdOf(supervisor['presentAddressStateId']),
      presentAddressCityId: siteSupervisorIdOf(supervisor['presentAddressCityId']),
      isPresentSameAsPermanent: supervisor['isPresentSameAsPermanent'] == true,
      qualification: supervisor['qualification'] as String?,
      experience: supervisor['experience']?.toString(),
      leavePolicyId: siteSupervisorIdOf(supervisor['leavePolicyId']) ?? siteSupervisorIdOf(leavePolicy?['_id']),
      leavePolicyName: leavePolicy?['policyName'] as String?,
      weekOffDays: weekOff is List ? weekOff.whereType<num>().map((day) => day.toInt()).toList() : const [],
      siteIds: siteIds is List ? siteIds.map(siteSupervisorIdOf).whereType<String>().toList() : const [],
      sites: sites is List
          ? sites.whereType<Map>().map((item) => SiteSupervisorSiteRef.fromJson(Map<String, dynamic>.from(item))).toList()
          : const [],
      documents: documents is List
          ? documents.whereType<Map>().map((item) => SiteSupervisorDocument.fromJson(Map<String, dynamic>.from(item))).toList()
          : const [],
    );
  }

  final String id;
  final String? name;
  final String? email;
  final String? mobile;
  final String? profileImage;
  final int? isActive;
  final String? createdAt;
  final String? address;
  final String? countryId;
  final String? stateId;
  final String? cityId;
  final String? permanentCountry;
  final String? permanentState;
  final String? permanentCity;
  final String? presentCountry;
  final String? presentState;
  final String? presentCity;
  final String? nationalityDisplay;
  final String? supervisorNumber;
  final String? gender;
  final String? dateOfBirth;
  final String? height;
  final String? weight;
  final String? joinDate;
  final String? notes;
  final String? nationality;
  final String? civilId;
  final String? civilIdExpiryDate;
  final String? passportNumber;
  final String? passportExpiryDate;
  final String? drivingLicence;
  final String? drivingLicenceExpiryDate;
  final String? presentAddress;
  final String? presentAddressCountryId;
  final String? presentAddressStateId;
  final String? presentAddressCityId;
  final bool isPresentSameAsPermanent;
  final String? qualification;
  final String? experience;
  final String? leavePolicyId;
  final String? leavePolicyName;
  final List<int> weekOffDays;
  final List<String> siteIds;
  final List<SiteSupervisorSiteRef> sites;
  final List<SiteSupervisorDocument> documents;

  @override
  List<Object?> get props => [id, name, email, mobile, siteIds, leavePolicyId, documents];
}
