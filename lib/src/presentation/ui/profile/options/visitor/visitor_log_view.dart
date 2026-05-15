import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/company/company_visitor_list_view.dart';
import 'package:security_saas/src/utils/enum.dart';

class VisitorLogView extends StatelessWidget {
  const VisitorLogView({super.key});

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return switch (userType) {
      null => const SizedBox(),
      UserType.admin => throw UnimplementedError(),
      UserType.subAdmin => throw UnimplementedError(),
      UserType.company => const CompanyVisitorListView(),
      UserType.supervisor => const CompanyVisitorListView(),
      UserType.guard => const SecurityVisitorListView(),
      UserType.patrolling => throw UnimplementedError(),
      UserType.maintenance => throw UnimplementedError(),
      UserType.sites => throw UnimplementedError(),
    };
  }
}

enum VisitorType {
  add('Add'),
  edit('Edit');

  final String? value;

  const VisitorType(this.value);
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
  final String? notes;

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
    this.notes,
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
      'notes': notes,
    };
  }

  factory AddVisitorArgs.fromMap(Map<String, dynamic> map) {
    return AddVisitorArgs(
      visitorId: map['visitorId'] as String,
      moduleType: map['moduleType'] as String,
      name: map['name'] as String,
      mobile: map['mobile'] as String,
      mobileCode: map['mobileCode'] as String,
      checkIn: map['checkIn'] as DateTime,
      checkOut: map['checkOut'] as DateTime,
      vehicleNo: map['vehicleNo'] as String,
      civilId: map['civilId'] as String,
      passportNumber: map['passportNumber'] as String,
      purpose: map['purpose'] as int,
      notes: map['notes'] as String,
    );
  }
}
