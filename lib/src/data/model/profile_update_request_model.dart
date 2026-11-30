import 'package:json_annotation/json_annotation.dart';

part 'profile_update_request_model.g.dart';

@JsonSerializable()
class ProfileUpdateRequestModel {
  @JsonKey(name: '_id')
  final String? id;

  final ProfileUpdateEmployee? employee;
  final ProfileUpdateSite? site;

  /// Overall request status: 0=Pending, 1=Approved, 2=Rejected
  final int? status;

  /// Company-side approval status: 0=Pending, 1=Approved, 2=Rejected
  final int? companyStatus;

  /// Site-side approval status: 0=Pending, 1=Approved, 2=Rejected
  final int? siteStatus;

  /// List of changed fields with old and new values
  final List<ProfileUpdateChange>? changes;

  final String? rejectionReason;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  const ProfileUpdateRequestModel({
    this.id,
    this.employee,
    this.site,
    this.status,
    this.companyStatus,
    this.siteStatus,
    this.changes,
    this.rejectionReason,
    this.createdAt,
    this.updatedAt,
  });

  ProfileUpdateRequestModel copyWith({
    String? id,
    ProfileUpdateEmployee? employee,
    ProfileUpdateSite? site,
    int? status,
    int? companyStatus,
    int? siteStatus,
    List<ProfileUpdateChange>? changes,
    String? rejectionReason,
    DateTime? createdAt,
    DateTime? updatedAt,
  }) {
    return ProfileUpdateRequestModel(
      id: id ?? this.id,
      employee: employee ?? this.employee,
      site: site ?? this.site,
      status: status ?? this.status,
      companyStatus: companyStatus ?? this.companyStatus,
      siteStatus: siteStatus ?? this.siteStatus,
      changes: changes ?? this.changes,
      rejectionReason: rejectionReason ?? this.rejectionReason,
      createdAt: createdAt ?? this.createdAt,
      updatedAt: updatedAt ?? this.updatedAt,
    );
  }

  factory ProfileUpdateRequestModel.fromJson(Map<String, dynamic> json) {
    final Map<String, dynamic> mutableJson = Map<String, dynamic>.from(json);

    // Map backend keys to expected model keys
    if (mutableJson['guardId'] != null && mutableJson['employee'] == null) {
      mutableJson['employee'] = mutableJson['guardId'];
    }
    if (mutableJson['site'] == null) {
      mutableJson['site'] = mutableJson['siteManagementId'] ?? mutableJson['siteId'];
    }

    // Extract dynamic changed fields into the 'changes' list
    if (mutableJson['changes'] == null) {
      List<Map<String, dynamic>> extractedChanges = [];
      final baseFields = {
        '_id',
        'guardId',
        'companyId',
        'siteId',
        'siteManagementId',
        'siteSupervisorId',
        'previousSiteManagementId',
        'siteStatus',
        'siteActionedAt',
        'companyStatus',
        'companyApprovedBy',
        'companyActionedAt',
        'status',
        'rejectionReason',
        'escalatedAt',
        'previousSiteId',
        'isSiteTransfer',
        'isSiteTransferAt',
        'createdAt',
        'updatedAt',
        '__v',
        'v',
        'employee',
        'site',
        'changes',
      };

      String? formatValue(dynamic val) {
        if (val == null) return null;
        if (val is Map) {
          if (val.containsKey('fullAddress')) {
            return val['fullAddress']?.toString();
          }
          return val.values.map((v) => v?.toString() ?? '').where((s) => s.isNotEmpty).join(', ');
        }
        return val.toString();
      }

      mutableJson.forEach((key, value) {
        if (!baseFields.contains(key) && !key.endsWith('Id') && value != null) {
          if (value is Map && (value.containsKey('requestedValue') || value.containsKey('currentValue'))) {
            extractedChanges.add({
              'field': key,
              'currentValue': formatValue(value['currentValue']),
              'requestedValue': formatValue(value['requestedValue']),
            });
          } else {
            extractedChanges.add({'field': key, 'currentValue': null, 'requestedValue': formatValue(value)});
          }
        }
      });
      mutableJson['changes'] = extractedChanges;
    }

    return _$ProfileUpdateRequestModelFromJson(mutableJson);
  }

  Map<String, dynamic> toJson() => _$ProfileUpdateRequestModelToJson(this);
}

@JsonSerializable()
class ProfileUpdateEmployee {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;
  final String? profileImage;

  const ProfileUpdateEmployee({this.id, this.name, this.profileImage});

  factory ProfileUpdateEmployee.fromJson(Map<String, dynamic> json) => _$ProfileUpdateEmployeeFromJson(json);

  Map<String, dynamic> toJson() => _$ProfileUpdateEmployeeToJson(this);
}

@JsonSerializable()
class ProfileUpdateSite {
  @JsonKey(name: '_id')
  final String? id;
  final String? name;

  const ProfileUpdateSite({this.id, this.name});

  factory ProfileUpdateSite.fromJson(Map<String, dynamic> json) => _$ProfileUpdateSiteFromJson(json);

  Map<String, dynamic> toJson() => _$ProfileUpdateSiteToJson(this);
}

@JsonSerializable()
class ProfileUpdateChange {
  /// e.g. "email", "mobile", "name"
  final String? field;

  /// The current/old value
  final String? currentValue;

  /// The newly requested value
  final String? requestedValue;

  const ProfileUpdateChange({this.field, this.currentValue, this.requestedValue});

  factory ProfileUpdateChange.fromJson(Map<String, dynamic> json) => _$ProfileUpdateChangeFromJson(json);

  Map<String, dynamic> toJson() => _$ProfileUpdateChangeToJson(this);
}
