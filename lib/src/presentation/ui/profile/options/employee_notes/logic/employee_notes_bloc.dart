import 'dart:async';

import 'package:file_picker/file_picker.dart';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:image_picker/image_picker.dart';
import 'package:path/path.dart' as path;
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/employee_note_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/response/auth.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/log.dart';

import 'employee_notes_event.dart';
import 'employee_notes_state.dart';

base class EmployeeNotesBloc extends PaginationListBloc<EmployeeNoteData> with HydratedMixin {
  final CompanyRepository companyRepository;
  final GuardRepository guardRepository;
  final AmazonRepository amazonRepository;
  final int? loggedInUserType;
  final SiteData? initialSite;
  bool hasEmployeeListNotesPermission;
  Timer? _debounce;

  EmployeeNotesBloc({
    required this.companyRepository,
    required this.guardRepository,
    required this.amazonRepository,
    this.loggedInUserType,
    this.initialSite,
    this.hasEmployeeListNotesPermission = true,
  }) : super(EmployeeNotesState(selectedSiteId: initialSite?.id)) {
    hydrate();
    on<SearchEmployeeNotes>(_onSearchEmployeeNotes);
    on<FilterByGuard>(_onFilterByGuard);
    on<FilterBySite>(_onFilterBySite);
    on<ChangeTab>(_onChangeTab);
    on<GetGuardsList>(_onGetGuardsList);
    on<GetSitesList>(_onGetSitesList);
    on<AddNote>(_onAddNote);
    on<UpdateNote>(_onUpdateNote);
    on<DeleteNote>(_onDeleteNote);
    on<UpdatePermissionStatus>(_onUpdatePermissionStatus);
  }

  Future<void> _onUpdatePermissionStatus(
    UpdatePermissionStatus event,
    Emitter<PaginationListState<EmployeeNoteData>> emit,
  ) async {
    if (hasEmployeeListNotesPermission != event.hasPermission) {
      hasEmployeeListNotesPermission = event.hasPermission;
      emit((state as EmployeeNotesState).copyWith(currentTab: 0, data: [], reachAtEnd: false));
      add(const RefreshPaginationList());
    }
  }

  List<UserType> getActiveTabs() {
    if (initialSite != null) {
      return [UserType.siteManagement, UserType.siteSupervisor, UserType.guard];
    }

    if (loggedInUserType == null) return [UserType.guard];

    if (loggedInUserType == UserType.subAdmin.value) {
      return [UserType.subAdmin, UserType.company, UserType.siteManagement, UserType.siteSupervisor, UserType.guard];
    } else if (loggedInUserType == UserType.company.value) {
      return [UserType.company, UserType.siteManagement, UserType.siteSupervisor, UserType.guard];
    } else if (loggedInUserType == UserType.siteSupervisor.value) {
      return [UserType.siteSupervisor, UserType.guard];
    } else if (loggedInUserType == UserType.companyRole.value) {
      if (hasEmployeeListNotesPermission) {
        return [UserType.company, UserType.siteManagement, UserType.siteSupervisor, UserType.guard];
      } else {
        return [UserType.company];
      }
    } else {
      return [UserType.guard];
    }
  }

  @override
  Future<void> onRefreshPaginationList(
    RefreshPaginationList event,
    Emitter<PaginationListState<EmployeeNoteData>> emit,
  ) async {
    final notesState = state as EmployeeNotesState;
    emit(
      EmployeeNotesState(
        loading: true,
        // Keep existing data so list stays visible during refresh (no shimmer flash)
        data: notesState.data,
        guards: notesState.guards,
        sites: notesState.sites,
        searchQuery: notesState.searchQuery,
        selectedGuardId: notesState.selectedGuardId,
        selectedSiteId: notesState.selectedSiteId,
        currentTab: notesState.currentTab,
        reachAtEnd: false,
      ),
    );
    add(const FetchPaginationList());
  }

  @override
  Future<List<EmployeeNoteData>> fetchListData(int page) {
    final notesState = state as EmployeeNotesState;
    final activeTabs = getActiveTabs();

    if (activeTabs.length > 1) {
      final currentTabType = notesState.currentTab < activeTabs.length
          ? activeTabs[notesState.currentTab]
          : activeTabs.first;

      return companyRepository.getNotes(
        page: page,
        limit: pageSize,
        search: notesState.searchQuery.isEmpty ? null : notesState.searchQuery,
        userType: currentTabType.value,
        guardId: currentTabType == UserType.guard ? notesState.selectedGuardId : null,
        siteId: initialSite != null
            ? initialSite!.id
            : (currentTabType == UserType.siteManagement || currentTabType == UserType.siteSupervisor
                  ? notesState.selectedSiteId
                  : null),
      );
    } else {
      final singleTabType = activeTabs.isNotEmpty ? activeTabs.first : UserType.guard;
      return companyRepository.getNotes(
        page: page,
        limit: pageSize,
        search: notesState.searchQuery.isEmpty ? null : notesState.searchQuery,
        userType: singleTabType.value,
        siteId: initialSite?.id,
      );
    }
  }

  Future<void> _onSearchEmployeeNotes(
    SearchEmployeeNotes event,
    Emitter<PaginationListState<EmployeeNoteData>> emit,
  ) async {
    emit((state as EmployeeNotesState).copyWith(searchQuery: event.query));
    if (_debounce?.isActive ?? false) _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 500), () {
      add(const RefreshPaginationList());
    });
  }

  Future<void> _onFilterByGuard(FilterByGuard event, Emitter<PaginationListState<EmployeeNoteData>> emit) async {
    emit((state as EmployeeNotesState).copyWith(selectedGuardId: event.guardId, clearGuard: event.guardId == null));
    add(const RefreshPaginationList());
  }

  Future<void> _onFilterBySite(FilterBySite event, Emitter<PaginationListState<EmployeeNoteData>> emit) async {
    emit((state as EmployeeNotesState).copyWith(selectedSiteId: event.siteId, clearSite: event.siteId == null));
    add(const RefreshPaginationList());
  }

  Future<void> _onChangeTab(ChangeTab event, Emitter<PaginationListState<EmployeeNoteData>> emit) async {
    emit((state as EmployeeNotesState).copyWith(currentTab: event.tabIndex, data: [], reachAtEnd: false));
    add(const RefreshPaginationList());
  }

  Future<void> _onGetGuardsList(GetGuardsList event, Emitter<PaginationListState<EmployeeNoteData>> emit) async {
    try {
      final response = await guardRepository.getGuardList(page: 0);
      emit((state as EmployeeNotesState).copyWith(guards: response));
    } catch (e) {
      Log.error('Failed to fetch guards for filter: $e');
    }
  }

  Future<void> _onGetSitesList(GetSitesList event, Emitter<PaginationListState<EmployeeNoteData>> emit) async {
    if (loggedInUserType == UserType.siteSupervisor.value) return;

    try {
      final response = await companyRepository.getSiteList(page: 1, limit: 1000);
      emit((state as EmployeeNotesState).copyWith(sites: response));
    } catch (e) {
      Log.error('Failed to fetch sites for filter: $e');
    }
  }

  Future<List<UploadFileResponse>> _uploadDocuments(List<dynamic>? documents) async {
    if (documents == null || documents.isEmpty) return [];

    final uploadedFiles = <UploadFileResponse>[];
    final filesToUpload = <XFile>[];

    for (final doc in documents) {
      if (doc is UploadFileResponse) {
        uploadedFiles.add(doc);
      } else if (doc is XFile) {
        filesToUpload.add(doc);
      } else if (doc is PlatformFile) {
        if (doc.path != null) {
          filesToUpload.add(XFile(doc.path!));
        }
      } else if (doc is String) {
        uploadedFiles.add(UploadFileResponse(path: doc, name: path.basename(doc), type: 'document'));
      } else {
        filesToUpload.add(XFile(doc.path as String));
      }
    }

    if (filesToUpload.isNotEmpty) {
      final uploadResult = await amazonRepository.uploadUserFilesToS3(files: filesToUpload, folderType: 'document');
      for (final file in uploadResult) {
        final key = file.filename;
        if (key != null && key.isNotEmpty) {
          final size = file.xFile != null ? await file.xFile!.length() : 0;
          uploadedFiles.add(
            UploadFileResponse(path: key, name: path.basename(file.xFile?.name ?? key), size: size, type: 'document'),
          );
        }
      }
    }

    return uploadedFiles;
  }

  Future<void> _onAddNote(AddNote event, Emitter<PaginationListState<EmployeeNoteData>> emit) async {
    emit((state as EmployeeNotesState).copyWith(isSubmitting: true));
    try {
      final documentUrls = await _uploadDocuments(event.documents);
      await companyRepository.addUpdateNote(
        title: event.title,
        description: event.description,
        date: event.date,
        document: documentUrls,
      );
    } catch (e) {
      Log.error('AddNote: $e');
    } finally {
      emit((state as EmployeeNotesState).copyWith(isSubmitting: false));
    }
    add(const RefreshPaginationList());
  }

  Future<void> _onUpdateNote(UpdateNote event, Emitter<PaginationListState<EmployeeNoteData>> emit) async {
    emit((state as EmployeeNotesState).copyWith(isSubmitting: true));
    try {
      final documentUrls = await _uploadDocuments(event.documents);
      await companyRepository.addUpdateNote(
        noteId: event.noteId,
        title: event.title,
        description: event.description,
        date: event.date,
        document: documentUrls,
      );
    } catch (e) {
      Log.error('UpdateNote: $e');
    } finally {
      emit((state as EmployeeNotesState).copyWith(isSubmitting: false));
    }
    add(const RefreshPaginationList());
  }

  Future<void> _onDeleteNote(DeleteNote event, Emitter<PaginationListState<EmployeeNoteData>> emit) async {
    await processRequest(
      () => companyRepository.deleteNote(event.noteId),
      loadingHandler: (value) => emit((state as EmployeeNotesState).copyWith(isSubmitting: value)),
      errorHandler: (e, [st]) => Log.error('DeleteNote: $e'),
    );
    add(const RefreshPaginationList());
  }

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }

  @override
  PaginationListState<EmployeeNoteData>? fromJson(Map<String, dynamic> json) {
    try {
      if (json['data'] != null) {
        final data = (json['data'] as List).map((e) => EmployeeNoteData.fromJson(e as Map<String, dynamic>)).toList();
        return (state as EmployeeNotesState).copyWith(data: data, loading: false);
      }
    } catch (_) {}
    return null;
  }

  @override
  Map<String, dynamic>? toJson(PaginationListState<EmployeeNoteData> state) {
    final notesState = state as EmployeeNotesState;
    if (notesState.searchQuery.isNotEmpty || notesState.selectedGuardId != null || notesState.selectedSiteId != null) {
      clear();
      return null;
    }
    return {'data': state.data.map((e) => e.toJson()).toList()};
  }
}
