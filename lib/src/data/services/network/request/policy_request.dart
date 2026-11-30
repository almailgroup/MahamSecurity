import 'package:equatable/equatable.dart';
import 'package:security_saas/src/utils/constants.dart';
import 'package:security_saas/src/utils/enum.dart';

enum PolicyTargetType {
  company(UserType.company),
  siteManagement(UserType.siteManagement),
  siteSupervisor(UserType.siteSupervisor),
  employee(UserType.guard);

  const PolicyTargetType(this.userType);

  final UserType userType;

  int get value => userType.value;

  static PolicyTargetType fromInt(int? val) {
    switch (val) {
      case 1:
      case 3:
        return PolicyTargetType.company;
      case 6:
        return PolicyTargetType.siteManagement;
      case 2:
      case 8:
        return PolicyTargetType.siteSupervisor;
      case 5:
      case 7:
        return PolicyTargetType.employee;
      default:
        return PolicyTargetType.company;
    }
  }

  static PolicyTargetType forUserType(int? userType) {
    switch (userType) {
      case 6:
        return PolicyTargetType.siteManagement;
      case 2:
      case 8:
        return PolicyTargetType.siteSupervisor;
      case 5:
      case 7:
        return PolicyTargetType.employee;
      default:
        return PolicyTargetType.company;
    }
  }
}

// ---------------------------------------------------------------------------

/// Query params for GET /policies/get-policies
class PolicyQueryParams extends Equatable {
  const PolicyQueryParams({
    required this.page,
    this.limit = AppConstants.pageSize,
    this.search,
    this.status = 'all',
    required this.type,
    this.targetType,
  });

  final int page;
  final int limit;
  final String? search;
  final String status;
  final String type; // 'created' | 'assigned'
  final int? targetType; // null = all, 3 = company, 6 = site management, 8 = site supervisor, 5 = employee

  @override
  List<Object?> get props => [page, limit, search, status, type, targetType];

  Map<String, dynamic> toJson() {
    final map = <String, dynamic>{
      'page': page,
      'limit': limit,
      'status': status,
      'type': type,
      'userType': targetType != null ? targetType.toString() : 'all',
    };
    if (search != null && search!.isNotEmpty) {
      map['search'] = search;
    }
    return map;
  }
}


// ---------------------------------------------------------------------------

/// POST body for /policies/add-update-policy
class PolicyRequest extends Equatable {
  const PolicyRequest({
    this.id = '',
    required this.title,
    required this.description,
    required this.targetType,
    this.roleCodes = const [],
    this.policyTemplate = '',
    this.document = const [],
  });

  final String id;
  final dynamic title; // String or Map<String, String>
  final dynamic description; // String or Map<String, String>
  /// Integer UserType value sent to the server (e.g. 3, 5, 8).
  final int targetType;
  final List<String> roleCodes;
  final String policyTemplate;
  final List<dynamic> document;

  static Map<String, dynamic> _formatLangMap(dynamic input) {
    final String defaultVal;
    final String en, hi, ar, ur;

    if (input is Map) {
      defaultVal = (input['EN'] ?? input['en'] ?? input['HI'] ?? input['hi'] ??
              input['AR'] ?? input['ar'] ?? input['UR'] ?? input['ur'] ??
              input.values.firstWhere(
                (v) => v.toString().trim().isNotEmpty,
                orElse: () => '',
              ))
          .toString()
          .trim();

      en = (input['EN'] ?? input['en'] ?? '').toString().trim();
      hi = (input['HI'] ?? input['hi'] ?? '').toString().trim();
      ar = (input['AR'] ?? input['ar'] ?? '').toString().trim();
      ur = (input['UR'] ?? input['ur'] ?? '').toString().trim();
    } else {
      defaultVal = input?.toString().trim() ?? '';
      en = hi = ar = ur = '';
    }

    return {
      'en': en.isNotEmpty ? en : defaultVal,
      'hi': hi.isNotEmpty ? hi : defaultVal,
      'ar': ar.isNotEmpty ? ar : defaultVal,
      'ur': ur.isNotEmpty ? ur : defaultVal,
    };
  }

  @override
  List<Object?> get props => [id, title, description, targetType, roleCodes, policyTemplate, document];

  Map<String, dynamic> toJson() => {
        '_id': id,
        'title': _formatLangMap(title),
        'description': _formatLangMap(description),
        'targetType': targetType, // UserType int: 3 | 5 | 8
        'roleCodes': roleCodes,
        'policyTemplate': policyTemplate,
        'document': document,
      };
}

// ---------------------------------------------------------------------------

/// Query params for DELETE /policies/delete-policy
class DeletePolicyRequest extends Equatable {
  const DeletePolicyRequest({required this.policyId});

  final String policyId;

  @override
  List<Object?> get props => [policyId];

  Map<String, dynamic> toJson() => {'policyId': policyId};
}
