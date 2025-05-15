import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:image_picker/image_picker.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/utils/log.dart';
import 'edit_profile_event.dart';
import 'edit_profile_state.dart';

base class EditProfileBloc extends BaseBloc<EditProfileEvent, EditProfileState> {
  EditProfileBloc(super.initialState) {
    on<PickImageRequested>(onPickImageRequested);
  }

  Future<void> onPickImageRequested(PickImageRequested event, Emitter<EditProfileState> emit) async {
    // final permissionResult = await PermissionHelper.storage.requestPermission();
    // if (permissionResult == PermissionResult.denied) return;
    Log.debug('this is called');
    try {
      emit(state.copyWith(isLoading: true));
      Log.debug('this1111 is called');
      final pickedFile = await ImagePicker().pickImage(source: event.source);
      if (pickedFile != null) {
        emit(state.copyWith(selectedImage: pickedFile.path));
      }
    } catch (e) {
      Log.error('e====>$e');
    } finally {
      emit(state.copyWith(isLoading: false));
    }
  }

  Future<bool> resolveNotificationPermission() async {
    final permissionResult = await PermissionHelper.notification.requestPermission();
    return permissionResult == PermissionResult.granted;
  }
}
