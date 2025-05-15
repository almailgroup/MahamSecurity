import 'package:equatable/equatable.dart';
import 'package:security_saas/src/utils/enum.dart';

class ProfileState extends Equatable {
  final bool isNotification;
  final List<DrawerOptionEnum> drawerOptionsList;

  @override
  List<Object?> get props => [isNotification, drawerOptionsList];

  const ProfileState({this.isNotification = false, this.drawerOptionsList = const []});

  ProfileState copyWith({bool? isNotification, List<DrawerOptionEnum>? drawerOptionsList}) {
    return ProfileState(
      isNotification: isNotification ?? this.isNotification,
      drawerOptionsList: drawerOptionsList ?? this.drawerOptionsList,
    );
  }
}
