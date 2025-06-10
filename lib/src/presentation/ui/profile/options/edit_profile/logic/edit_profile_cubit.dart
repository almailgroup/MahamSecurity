import 'dart:ui';
import 'package:country_picker/country_picker.dart';
import 'package:flutter/material.dart';
import 'package:image_cropper/image_cropper.dart';
import 'package:image_picker/image_picker.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/user_repository.dart';
import 'package:security_saas/src/utils/form_inputs.dart';
import 'package:security_saas/src/utils/log.dart';
import 'edit_profile_state.dart';

base class EditProfileCubit extends BaseCubit<EditProfileState> {
  EditProfileCubit(super.initialState, {required UserRepository userRepository, required LoadingHandler loadingHandler})
    : _userRepository = userRepository,
      _loadingHandler = loadingHandler;

  final UserRepository _userRepository;
  final LoadingHandler _loadingHandler;

  Future<void> onPickImageRequested(ImageSource source, String profileImage) async {
    Log.debug('this is called');
    try {
      emit(state.copyWith(isLoading: true));

      final pickedFile = await ImagePicker().pickImage(source: source);

      if (pickedFile != null) {
        final croppedFile = await ImageCropper().cropImage(
          sourcePath: pickedFile.path,
          uiSettings: [
            AndroidUiSettings(
              toolbarTitle: 'Crop Image',
              statusBarColor: const Color(0xFFF2F4F7),
              // toolbarColor: context.mounted ? context.colorScheme.primary : null,
              // toolbarWidgetColor: context.mounted ? context.colorScheme.onPrimary : null,
              initAspectRatio: CropAspectRatioPreset.original,
              lockAspectRatio: false,
            ),
            IOSUiSettings(title: 'Crop Image'),
          ],
        );

        if (croppedFile != null) {
          Log.debug('new called00');

          if (profileImage.isNotEmpty) {
            onRemovePreviousProfilePicture(profileImage);
          }
          emit(state.copyWith(selectedImage: croppedFile.path));
          uploadProfilePicture(croppedFile.path);
        }
        emit(state.copyWith(isLoading: false));
      } else {
        emit(state.copyWith(isLoading: false));
      }
    } catch (e) {
      Log.error('e====>$e');
      emit(state.copyWith(isLoading: false));
    }
  }

  void onFirstNameChanged(String value) {
    emit(state.copyWith(firstName: UserNameInput.dirty(value)));
  }

  void onLastNameChanged(String value) {
    emit(state.copyWith(lastName: UserNameInput.dirty(value)));
  }

  void onEmailChanged(String value) {
    emit(state.copyWith(emailInput: EmailAddressInput.dirty(value)));
  }

  void onMobileChanged(String value, PhoneDetail phoneDetail) {
    emit(state.copyWith(mobileInput: MobileInput.dirty(value, phoneDetail)));
  }

  Future<void> updateProfile(String path) async {
    try {
      emit(state.copyWith(status: const ProgressStatus.processing()));
      await processRequest(
        () => _userRepository.updateProfile(profileImage: path),
        loadingHandler: _loadingHandler.handleLoading,
      );
      emit(state.copyWith(status: const ProgressStatus.success(true)));
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> uploadProfilePicture(String path) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _userRepository.uploadFiles(type: 'profile', upload: XFile(path)),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result != null) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
        updateProfile(result.first.path);
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }

  Future<void> onRemovePreviousProfilePicture(String filePath) async {
    if (state.isNotValid) return;

    try {
      emit(state.copyWith(status: const ProgressStatus.processing()));
      await processRequest(
        () => _userRepository.deletePreviousProfilePicture(filePath: filePath),
        loadingHandler: _loadingHandler.handleLoading,
      );
      emit(state.copyWith(status: const ProgressStatus.success(true)));
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}
