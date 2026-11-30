import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/guard.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/company/company_visitor_list_view.dart';
import 'package:security_saas/src/utils/enum.dart';

class VisitorLogView extends StatelessWidget {
  const VisitorLogView({super.key, this.initialSite});

  final SiteData? initialSite;

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return switch (userType) {
      null => const SizedBox(),
      UserType.admin => throw UnimplementedError(),
      UserType.subAdmin => throw UnimplementedError(),
      UserType.company => CompanyVisitorListView(initialSite: initialSite),
      UserType.companyRole => CompanyVisitorListView(initialSite: initialSite),
      UserType.guard => const SecurityVisitorListView(),
      UserType.siteManagement => throw UnimplementedError(),
      UserType.siteSupervisor => CompanyVisitorListView(initialSite: initialSite),
    };
  }
}

enum VisitorType {
  add('Add'),
  edit('Edit');

  final String? value;

  const VisitorType(this.value);
}

/// Existing vehicle data received from the server (for edit mode).
class ExistingVehicleArg {
  final String id;
  final String vehicleNo;
  final String? vehicleImageUrl;

  const ExistingVehicleArg({required this.id, required this.vehicleNo, this.vehicleImageUrl});
}

class AddVisitorArgs {
  final String? visitorId;
  final String? moduleType;
  final String? name;
  final String? mobile;
  final String? mobileCode;
  final DateTime? checkIn;
  final DateTime? checkOut;
  final String? vehicleNo;
  final String? civilId;
  final String? passportNumber;
  final int? purpose;
  final String? reason;
  final String? notes;
  final String? email;
  final VisitorFileData? documentImage;
  final bool hasVehicle;
  final List<ExistingVehicleArg> existingVehicles;
  final List<VisitorFileData>? passportImages;
  final List<VisitorFileData>? civilIdImages;

  const AddVisitorArgs({
    this.visitorId,
    this.moduleType,
    this.name,
    this.mobile,
    this.mobileCode,
    this.checkIn,
    this.checkOut,
    this.vehicleNo,
    this.civilId,
    this.passportNumber,
    this.purpose,
    this.reason,
    this.notes,
    this.email,
    this.documentImage,
    this.hasVehicle = false,
    this.existingVehicles = const [],
    this.passportImages,
    this.civilIdImages,
  });

  Map<String, dynamic> toMap() {
    return {
      'visitorId': visitorId,
      'moduleType': moduleType,
      'name': name,
      'mobile': mobile,
      'mobileCode': mobileCode,
      'checkIn': checkIn,
      'checkOut': checkOut,
      'vehicleNo': vehicleNo,
      'civilId': civilId,
      'passportNumber': passportNumber,
      'purpose': purpose,
      'reason': reason,
      'notes': notes,
      'email': email,
      'documentImage': documentImage?.toJson(),
      'hasVehicle': hasVehicle,
      'passportImages': passportImages?.map((x) => x.toJson()).toList(),
      'civilIdImages': civilIdImages?.map((x) => x.toJson()).toList(),
    };
  }

  factory AddVisitorArgs.fromMap(Map<String, dynamic> map) {
    return AddVisitorArgs(
      visitorId: map['visitorId'] as String?,
      moduleType: map['moduleType'] as String?,
      name: map['name'] as String?,
      mobile: map['mobile'] as String?,
      mobileCode: map['mobileCode'] as String?,
      checkIn: map['checkIn'] as DateTime?,
      checkOut: map['checkOut'] as DateTime?,
      vehicleNo: map['vehicleNo'] as String?,
      civilId: map['civilId'] as String?,
      passportNumber: map['passportNumber'] as String?,
      purpose: map['purpose'] as int?,
      reason: map['reason'] as String?,
      notes: map['notes'] as String?,
      email: map['email'] as String?,
      documentImage: map['documentImage'] != null
          ? VisitorFileData.fromJson(map['documentImage'] as Map<String, dynamic>)
          : null,
      hasVehicle: map['hasVehicle'] as bool? ?? false,
      passportImages: map['passportImages'] != null
          ? (map['passportImages'] as List)
              .map((x) => VisitorFileData.fromJson(x as Map<String, dynamic>))
              .toList()
          : null,
      civilIdImages: map['civilIdImages'] != null
          ? (map['civilIdImages'] as List)
              .map((x) => VisitorFileData.fromJson(x as Map<String, dynamic>))
              .toList()
          : null,
    );
  }
}
