import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/logic/profile_event.dart';
import 'package:security_saas/src/presentation/ui/profile/logic/profile_state.dart';
import 'package:security_saas/src/utils/enum.dart';

base class ProfileBloc extends BaseBloc<ProfileEvent, ProfileState> {
  ProfileBloc() : super(const ProfileState()) {
    on<SetProfileList>(profileListTile);
  }

  void profileListTile(SetProfileList event, Emitter<ProfileState> emit) {
    final list = DrawerOptionEnum.values.toList();
    emit(state.copyWith(drawerOptionsList: list));
  }
}
